export type MapCenter = {
  label: string;
  latitude: number;
  longitude: number;
};

export type OfflineMapMetadata = {
  id: 'pack-v1';
  preparedAt: string;
  tileCount: number;
  totalBytes: number;
  radiusKm: number;
  centers: MapCenter[];
};

const DB_NAME = 'korvo-offline-map-v1';
const DB_VERSION = 1;
const TILES_STORE = 'tiles';
const META_STORE = 'meta';

const SATELLITE_ORIGIN = 'https://tiles.maps.eox.at';
const SATELLITE_PATH_PREFIX = '/wmts/1.0.0/s2cloudless-2025_3857/default/g';
const TERRAIN_ORIGIN = 'https://s3.amazonaws.com';
const TERRAIN_PATH_PREFIX = '/elevation-tiles-prod/terrarium';
const OFFLINE_MAP_RADIUS_KM = 10;

type StoredTileRecord = {
  url: string;
  blob: Blob;
  size: number;
  savedAt: number;
};

function openOfflineMapDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(TILES_STORE)) {
        db.createObjectStore(TILES_STORE, { keyPath: 'url' });
      }
      if (!db.objectStoreNames.contains(META_STORE)) {
        db.createObjectStore(META_STORE, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('Não foi possível abrir o banco de dados do mapa offline.'));
  });
}

function idbRequest<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Falha na operação do mapa offline.'));
  });
}

function tileAt(longitude: number, latitude: number, level: number): { x: number; y: number } {
  const boundedLatitude = Math.max(-85.05112878, Math.min(85.05112878, latitude));
  const count = 2 ** level;
  const x = Math.floor(((longitude + 180) / 360) * count);
  const latitudeRadians = (boundedLatitude * Math.PI) / 180;
  const y = Math.floor(((1 - Math.asinh(Math.tan(latitudeRadians)) / Math.PI) / 2) * count);
  return {
    x: Math.max(0, Math.min(count - 1, x)),
    y: Math.max(0, Math.min(count - 1, y)),
  };
}

function addTileArea(
  target: Set<string>,
  center: MapCenter,
  minimumAreaLevel: number,
  maximumLevel: number,
  urlForTile: (level: number, x: number, y: number) => string,
) {
  const latitudeRadians = (center.latitude * Math.PI) / 180;
  for (let level = 0; level <= maximumLevel; level += 1) {
    const tile = tileAt(center.longitude, center.latitude, level);
    if (level < minimumAreaLevel) {
      target.add(urlForTile(level, tile.x, tile.y));
      continue;
    }
    const tileWidthKm = (40075.016686 * Math.cos(latitudeRadians)) / 2 ** level;
    const radiusInTiles = Math.max(1, Math.ceil(OFFLINE_MAP_RADIUS_KM / tileWidthKm));
    const count = 2 ** level;
    for (let offsetX = -radiusInTiles; offsetX <= radiusInTiles; offsetX += 1) {
      for (let offsetY = -radiusInTiles; offsetY <= radiusInTiles; offsetY += 1) {
        const x = tile.x + offsetX;
        const y = tile.y + offsetY;
        if (x < 0 || x >= count || y < 0 || y >= count) continue;
        target.add(urlForTile(level, x, y));
      }
    }
  }
}

export function buildOfflineMapTileUrls(centers: MapCenter[]): string[] {
  const urls = new Set<string>();
  for (const center of centers) {
    if (!Number.isFinite(center.latitude) || !Number.isFinite(center.longitude)) continue;
    addTileArea(
      urls,
      center,
      10,
      14,
      (level, x, y) => `${SATELLITE_ORIGIN}${SATELLITE_PATH_PREFIX}/${level}/${y}/${x}.jpg`,
    );
    addTileArea(
      urls,
      center,
      9,
      13,
      (level, x, y) => `${TERRAIN_ORIGIN}${TERRAIN_PATH_PREFIX}/${level}/${x}/${y}.png`,
    );
  }
  return [...urls];
}

export async function getOfflineMapStatus(): Promise<OfflineMapMetadata | null> {
  if (typeof indexedDB === 'undefined') return null;
  const db = await openOfflineMapDb();
  try {
    const tx = db.transaction(META_STORE, 'readonly');
    const result = (await idbRequest(tx.objectStore(META_STORE).get('pack-v1'))) as
      | OfflineMapMetadata
      | undefined;
    return result ?? null;
  } finally {
    db.close();
  }
}

async function fetchTileWithRetry(url: string): Promise<Blob> {
  let lastError: unknown = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await fetch(url, { mode: 'cors', credentials: 'omit' });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      return await response.blob();
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

async function saveTileRecord(db: IDBDatabase, record: StoredTileRecord): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(TILES_STORE, 'readwrite');
    tx.objectStore(TILES_STORE).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Falha ao gravar bloco do mapa offline.'));
    tx.onabort = () => reject(tx.error ?? new Error('Gravação do mapa offline interrompida.'));
  });
}

export async function downloadOfflineMapPack(
  centers: MapCenter[],
  onProgress?: (completed: number, total: number, label: string) => void,
): Promise<OfflineMapMetadata> {
  const uniqueCenters = centers.filter(
    (center, index, list) =>
      Number.isFinite(center.latitude) &&
      Number.isFinite(center.longitude) &&
      list.findIndex(
        (item) =>
          Math.abs(item.latitude - center.latitude) < 0.0005 &&
          Math.abs(item.longitude - center.longitude) < 0.0005,
      ) === index,
  );
  const urls = buildOfflineMapTileUrls(uniqueCenters);
  if (urls.length === 0) {
    throw new Error('Nenhuma coordenada de lançamento válida encontrada para preparar o mapa.');
  }

  const db = await openOfflineMapDb();
  try {
    const existingTx = db.transaction(TILES_STORE, 'readonly');
    const existingKeys = new Set(
      ((await idbRequest(existingTx.objectStore(TILES_STORE).getAllKeys())) as IDBValidKey[]).map(String),
    );

    let completed = 0;
    let cursor = 0;
    let failedCount = 0;
    const total = urls.length;

    onProgress?.(0, total, 'Verificando blocos de satélite e relevo 3D…');

    const workers = Array.from({ length: 6 }, async () => {
      while (cursor < urls.length) {
        const index = cursor;
        cursor += 1;
        const url = urls[index];
        const isSatellite = url.includes('/s2cloudless-');

        if (!existingKeys.has(url)) {
          try {
            const blob = await fetchTileWithRetry(url);
            await saveTileRecord(db, {
              url,
              blob,
              size: blob.size,
              savedAt: Date.now(),
            });
          } catch {
            failedCount += 1;
          }
        }

        completed += 1;
        onProgress?.(
          completed,
          total,
          isSatellite
            ? `Salvando imagens de satélite (${completed}/${total})…`
            : `Salvando relevo 3D do terreno (${completed}/${total})…`,
        );
      }
    });

    await Promise.all(workers);

    if (failedCount > Math.ceil(total * 0.15)) {
      throw new Error(
        `Conexão instável: ${failedCount} de ${total} blocos não puderam ser baixados. Tente novamente.`,
      );
    }

    const countTx = db.transaction(TILES_STORE, 'readonly');
    const allRecords = (await idbRequest(countTx.objectStore(TILES_STORE).getAll())) as StoredTileRecord[];
    const totalBytes = allRecords.reduce(
      (sum, item) => sum + (Number.isFinite(item.size) ? item.size : item.blob?.size ?? 0),
      0,
    );

    const metadata: OfflineMapMetadata = {
      id: 'pack-v1',
      preparedAt: new Date().toISOString(),
      tileCount: allRecords.length,
      totalBytes,
      radiusKm: OFFLINE_MAP_RADIUS_KM,
      centers: uniqueCenters,
    };

    await new Promise<void>((resolve, reject) => {
      const metaTx = db.transaction(META_STORE, 'readwrite');
      metaTx.objectStore(META_STORE).put(metadata);
      metaTx.oncomplete = () => resolve();
      metaTx.onerror = () => reject(metaTx.error ?? new Error('Não foi possível salvar o resumo do mapa offline.'));
    });

    return metadata;
  } finally {
    db.close();
  }
}
