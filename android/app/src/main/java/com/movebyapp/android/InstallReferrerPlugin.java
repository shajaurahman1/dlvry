package com.movebyapp.android;

import com.android.installreferrer.api.InstallReferrerClient;
import com.android.installreferrer.api.InstallReferrerStateListener;
import com.android.installreferrer.api.ReferrerDetails;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.PluginMethod;

// Reads back the Play Store "referrer" string a fresh install was tagged
// with (see the QR poster in the web app, which encodes referrer=shop=<id>
// into the Play Store install link). Play Store remembers this for the
// lifetime of the install, so it's only meaningful once, right after the
// very first launch — the JS side is responsible for only acting on it once.
@CapacitorPlugin(name = "InstallReferrer")
public class InstallReferrerPlugin extends Plugin {
    @PluginMethod
    public void getReferrer(PluginCall call) {
        InstallReferrerClient client = InstallReferrerClient.newBuilder(getContext()).build();
        client.startConnection(
            new InstallReferrerStateListener() {
                @Override
                public void onInstallReferrerSetupFinished(int responseCode) {
                    JSObject ret = new JSObject();
                    if (responseCode == InstallReferrerClient.InstallReferrerResponse.OK) {
                        try {
                            ReferrerDetails details = client.getInstallReferrer();
                            ret.put("referrer", details.getInstallReferrer());
                        } catch (Exception e) {
                            ret.put("referrer", (String) null);
                        }
                    } else {
                        ret.put("referrer", (String) null);
                    }
                    call.resolve(ret);
                    client.endConnection();
                }

                @Override
                public void onInstallReferrerServiceDisconnected() {
                    // No-op: if the call hasn't already resolved, the JS side's own
                    // timeout handles it instead of hanging indefinitely.
                }
            }
        );
    }
}
