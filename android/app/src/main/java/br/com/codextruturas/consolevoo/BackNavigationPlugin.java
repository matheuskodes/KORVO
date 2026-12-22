package br.com.codextruturas.consolevoo;

import androidx.activity.OnBackPressedCallback;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "BackNavigation")
public class BackNavigationPlugin extends Plugin {
    private OnBackPressedCallback backCallback;

    @Override
    public void load() {
        if (getActivity() == null) {
            return;
        }
        getActivity().runOnUiThread(() -> {
            backCallback = new OnBackPressedCallback(false) {
                @Override
                public void handleOnBackPressed() {
                    notifyListeners("back", new JSObject());
                    if (bridge != null && bridge.getWebView() != null) {
                        bridge.getWebView().evaluateJavascript(
                                "window.dispatchEvent(new CustomEvent('korvo:native-back'));",
                                null
                        );
                    }
                }
            };
            getActivity().getOnBackPressedDispatcher().addCallback(getActivity(), backCallback);
        });
    }

    @PluginMethod
    public void setEnabled(PluginCall call) {
        boolean enabled = Boolean.TRUE.equals(call.getBoolean("enabled", false));
        if (getActivity() != null) {
            getActivity().runOnUiThread(() -> {
                if (backCallback != null) {
                    backCallback.setEnabled(enabled);
                }
            });
        }
        call.resolve();
    }
}
