'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Focus,
  Globe2,
  Maximize2,
  Minimize2,
  Mountain,
  Pause,
  Play,
  RefreshCcw,
  RotateCcw,
  Satellite,
  WifiOff,
} from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';

type MapStatus =
  | { state: 'loading' }
  | { state: 'ready'; pointCount: number; offline: boolean }
  | { state: 'error'; message: string };

type AnimationPoint = {
  time_s: number;
  latitude_deg: number;
  longitude_deg: number;
  altitude_agl_m: number;
  e0: number;
  e1: number;
  e2: number;
  e3: number;
};

type TrajectoryMap3DProps = {
  kmlContent: string;
  vehicle: string;
  animationTrajectory?: AnimationPoint[] | null;
  parachuteDeploymentTime?: number | null;
  parachuteEvents?: Array<{
    name: string;
    kind: 'main' | 'drogue';
    trigger_time_s: number;
    deployment_time_s: number;
    diameter_m: number;
  }>;
  recoveryEnabled?: boolean;
  flightDuration?: number | null;
  apogeeTime?: number | null;
};

type PlaybackState = {
  ready: boolean;
  currentTime: number;
  duration: number;
  playing: boolean;
};

const INITIAL_PLAYBACK: PlaybackState = {
  ready: false,
  currentTime: 0,
  duration: 0,
  playing: false,
};

function formatTime(value: number) {
  if (!Number.isFinite(value)) return '0,0 s';
  return `${value.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} s`;
}

export function TrajectoryMap3D({
  kmlContent,
  vehicle,
  animationTrajectory,
  parachuteDeploymentTime,
  parachuteEvents,
  recoveryEnabled = true,
  flightDuration,
  apogeeTime,
}: TrajectoryMap3DProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [frameKey, setFrameKey] = useState(0);
  const [isExpanded, setIsExpanded] = useState(false);
  const [status, setStatus] = useState<MapStatus>({ state: 'loading' });
  const [playback, setPlayback] = useState<PlaybackState>(INITIAL_PLAYBACK);
  const [cameraMode, setCameraMode] = useState<'overview' | 'rocket'>('overview');
  const hasAnimation = Boolean(animationTrajectory?.length);

  const postToMap = useCallback((message: Record<string, unknown>) => {
    iframeRef.current?.contentWindow?.postMessage(message, window.location.origin);
  }, []);

  const sendTrajectory = useCallback(() => {
    postToMap({
      type: 'LOAD_TRAJECTORY_KML',
      kmlContent,
      vehicle,
      animationTrajectory: hasAnimation ? animationTrajectory : null,
      parachuteDeploymentTime,
      parachuteEvents,
      recoveryEnabled,
      flightDuration,
      apogeeTime,
    });
  }, [
    animationTrajectory,
    apogeeTime,
    flightDuration,
    hasAnimation,
    kmlContent,
    parachuteDeploymentTime,
    parachuteEvents,
    postToMap,
    recoveryEnabled,
    vehicle,
  ]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.source !== iframeRef.current?.contentWindow) return;

      const message = event.data;
      if (message?.type === 'TRAJECTORY_MAP_READY') sendTrajectory();
      if (message?.type === 'TRAJECTORY_MAP_RENDERED') {
        setStatus({
          state: 'ready',
          pointCount: Number(message.pointCount) || 0,
          offline: Boolean(message.offline),
        });
      }
      if (message?.type === 'TRAJECTORY_ANIMATION_READY') {
        setCameraMode('overview');
        setPlayback({
          ready: true,
          currentTime: Number(message.currentTime) || 0,
          duration: Number(message.duration) || 0,
          playing: Boolean(message.playing),
        });
      }
      if (message?.type === 'TRAJECTORY_ANIMATION_TICK') {
        setPlayback((current) => ({
          ...current,
          currentTime: Number(message.currentTime) || 0,
          playing: Boolean(message.playing),
        }));
      }
      if (message?.type === 'TRAJECTORY_MAP_ERROR') {
        setStatus({
          state: 'error',
          message: String(message.message || 'Não foi possível mostrar o mapa 3D.'),
        });
      }
    };

    window.addEventListener('message', onMessage);
    sendTrajectory();
    return () => window.removeEventListener('message', onMessage);
  }, [sendTrajectory]);

  useEffect(() => {
    postToMap({ type: 'RESIZE_TRAJECTORY_MAP' });
    const timer = window.setTimeout(() => {
      postToMap({ type: 'RESIZE_TRAJECTORY_MAP' });
    }, 120);

    if (!isExpanded) {
      return () => window.clearTimeout(timer);
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onNativeBack = (event: Event) => {
      event.stopImmediatePropagation();
      setIsExpanded(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsExpanded(false);
      }
    };

    window.addEventListener('korvo:native-back', onNativeBack, true);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('korvo:native-back', onNativeBack, true);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isExpanded, postToMap]);

  function toggleExpanded() {
    setIsExpanded((current) => !current);
  }

  function retry() {
    setStatus({ state: 'loading' });
    setPlayback(INITIAL_PLAYBACK);
    setCameraMode('overview');
    setFrameKey((current) => current + 1);
  }

  function setPlaying(playing: boolean) {
    if (!playback.ready) return;
    setPlayback((current) => ({ ...current, playing }));
    postToMap({ type: 'SET_TRAJECTORY_ANIMATION_PLAYING', playing });
  }

  function setAnimationTime(rawValue: number | readonly number[]) {
    if (!playback.ready) return;
    const numeric = Array.isArray(rawValue) ? Number(rawValue[0]) : Number(rawValue);
    const time = Math.min(playback.duration, Math.max(0, numeric || 0));
    setPlayback((current) => ({ ...current, currentTime: time, playing: false }));
    postToMap({ type: 'SET_TRAJECTORY_ANIMATION_TIME', time_s: time });
  }

  function resetAnimation() {
    setAnimationTime(0);
  }

  function toggleCameraMode() {
    if (!playback.ready) return;
    const nextMode = cameraMode === 'rocket' ? 'overview' : 'rocket';
    setCameraMode(nextMode);
    postToMap({ type: 'SET_TRAJECTORY_CAMERA_MODE', mode: nextMode });
  }

  const playButtonTone =
    vehicle === 'atlas'
      ? 'bg-[#2b95ff] text-[#04101f] hover:bg-[#4aa6ff]'
      : vehicle === 'calliope'
        ? 'bg-[#a855f7] text-white hover:bg-[#b975f9]'
        : 'bg-[#ff2a9d] text-[#16030d] hover:bg-[#ff4db0]';

  const activeBadgeTone =
    vehicle === 'atlas'
      ? 'border-blue-300/35 bg-blue-500/25 text-blue-100'
      : vehicle === 'calliope'
        ? 'border-purple-300/35 bg-purple-500/25 text-purple-100'
        : 'border-pink-300/35 bg-pink-500/25 text-pink-100';

  const playLabel = playback.playing
    ? 'Pausar'
    : playback.currentTime > 0.1 && playback.currentTime < playback.duration - 0.1
      ? 'Continuar'
      : 'Iniciar voo';

  return (
    <div
      ref={containerRef}
      className={
        isExpanded
          ? 'fixed inset-0 z-50 flex flex-col justify-between bg-[#060910] text-white'
          : 'relative isolate flex flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#070b12] text-white shadow-xl'
      }
    >
      {/* Top Status & Expand/Minimize Bar — safely below Android notification bar when expanded */}
      <div
        className={
          isExpanded
            ? 'flex shrink-0 items-center justify-between gap-3 border-b border-white/12 bg-[#090e18]/95 px-4 pb-3 pt-[max(env(safe-area-inset-top,0px),48px)]'
            : 'flex shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-[#0a0f1a] px-3 py-2.5 sm:px-4'
        }
      >
        <div className="flex min-w-0 flex-wrap items-center gap-1.5 sm:gap-2">
          <Badge className="border-white/15 bg-white/[0.08] text-white hover:bg-white/[0.08]">
            <Globe2 className="size-3.5" />
            {status.state === 'ready'
              ? `${status.pointCount.toLocaleString('pt-BR')} pontos`
              : status.state === 'error'
                ? 'Mapa indisponível'
                : 'Carregando mapa'}
          </Badge>
          {status.state === 'ready' ? (
            <Badge className="border-white/15 bg-white/[0.08] text-white hover:bg-white/[0.08]">
              {status.offline ? <WifiOff className="size-3.5" /> : <Satellite className="size-3.5" />}
              {status.offline ? 'Recorte offline' : 'Satélite + relevo'}
            </Badge>
          ) : null}
          {status.state === 'ready' ? (
            <Badge className="hidden border-white/15 bg-white/[0.08] text-white hover:bg-white/[0.08] sm:inline-flex">
              <Mountain className="size-3.5" /> Terreno real
            </Badge>
          ) : null}
          {playback.ready ? (
            <Badge className={activeBadgeTone}>
              <Play className="size-3.5" /> {hasAnimation ? 'Animação 6-DOF' : 'Animação 3D'}
            </Badge>
          ) : null}
        </div>

        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-9 shrink-0 rounded-xl border-white/20 bg-white/[0.08] px-3 text-xs font-semibold text-white hover:bg-white/15"
          onClick={toggleExpanded}
          aria-label={isExpanded ? 'Sair da tela cheia' : 'Expandir mapa 3D'}
          title={isExpanded ? 'Minimizar mapa' : 'Tela cheia'}
        >
          {isExpanded ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
          <span>{isExpanded ? 'Reduzir' : 'Expandir'}</span>
        </Button>
      </div>

      {/* Central 3D Map Region */}
      <div
        className={
          isExpanded
            ? 'flex min-h-0 flex-1 flex-col justify-center px-3 py-3 sm:px-6 sm:py-5'
            : 'w-full'
        }
      >
        <div
          className={
            isExpanded
              ? 'relative mx-auto h-full max-h-[68vh] w-full max-w-6xl overflow-hidden rounded-2xl border border-white/15 bg-[#05070a] shadow-[0_20px_70px_rgba(0,0,0,0.65)] sm:max-h-[76vh]'
              : 'relative h-[390px] w-full bg-[#05070a] sm:h-[490px]'
          }
        >
          <iframe
            key={frameKey}
            ref={iframeRef}
            src="/trajectory-map.html"
            title="Mapa 3D interativo da trajetória do foguete"
            className="h-full w-full border-0 fullscreen:h-full"
            onLoad={sendTrajectory}
            allow="fullscreen"
          />

          {status.state === 'error' ? (
            <div className="absolute inset-0 z-20 grid place-items-center bg-[#07090d]/95 p-6 text-center text-white">
              <div className="max-w-sm">
                <div className="mx-auto grid size-12 place-items-center rounded-full bg-white/10">
                  <WifiOff className="size-5 text-amber-300" />
                </div>
                <p className="mt-4 font-semibold">Não foi possível carregar o mapa 3D</p>
                <p className="mt-2 text-sm leading-6 text-white/65">{status.message}</p>
                <Button type="button" variant="secondary" className="mt-4" onClick={retry}>
                  <RefreshCcw /> Tentar novamente
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {/* Bottom Dedicated Flight Playback & Camera Controls — safely above Android gesture bar */}
      <div
        className={
          isExpanded
            ? 'shrink-0 border-t border-white/12 bg-[#090e18]/95 px-4 pt-3 pb-[max(env(safe-area-inset-bottom,0px),28px)]'
            : 'shrink-0 border-t border-white/10 bg-[#0a0f1a] p-3 sm:px-4'
        }
      >
        <div className="mx-auto max-w-6xl space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                disabled={!playback.ready}
                className={`h-10 rounded-xl px-4 font-semibold shadow-md disabled:bg-white/10 disabled:text-white/45 ${playButtonTone}`}
                onClick={() => setPlaying(!playback.playing)}
                aria-label={playback.playing ? 'Pausar animação do voo' : 'Iniciar animação do voo'}
              >
                {playback.playing ? <Pause className="size-4" /> : <Play className="size-4" />}
                <span>{playback.ready ? playLabel : 'Preparando voo…'}</span>
              </Button>

              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!playback.ready}
                className="h-10 rounded-xl border-white/18 bg-white/[0.06] px-3 text-white hover:bg-white/14 disabled:opacity-40"
                onClick={resetAnimation}
                aria-label="Voltar ao início do voo"
                title="Reiniciar do lançamento"
              >
                <RotateCcw className="size-4" />
              </Button>
            </div>

            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!playback.ready}
              className={`h-10 rounded-xl px-3 text-xs font-semibold disabled:opacity-40 ${
                cameraMode === 'rocket'
                  ? activeBadgeTone
                  : 'border-white/18 bg-white/[0.06] text-white hover:bg-white/14'
              }`}
              onClick={toggleCameraMode}
              aria-label={cameraMode === 'rocket' ? 'Voltar à visão geral da trajetória' : 'Focar câmera no foguete'}
            >
              <Focus className="size-4" />
              <span>{cameraMode === 'rocket' ? 'Visão geral' : 'Seguir foguete'}</span>
            </Button>
          </div>

          <div className="flex items-center gap-3">
            <Slider
              value={playback.currentTime}
              min={0}
              max={Math.max(playback.duration, 0.1)}
              step={0.05}
              disabled={!playback.ready}
              onValueChange={setAnimationTime}
              aria-label="Linha do tempo do voo"
              className="min-w-0 flex-1"
            />
            <span className="w-[96px] shrink-0 text-right font-mono text-[11px] text-white/85 sm:w-[116px] sm:text-xs">
              {formatTime(playback.currentTime)} / {formatTime(playback.duration)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
