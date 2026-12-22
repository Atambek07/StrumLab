package kg.strumlab.app;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

// Пульт для селфи и кнопки громкости листают песню, пока открыт режим игры с «Педалью».
@CapacitorPlugin(name = "PageKeys")
public class PageKeysPlugin extends Plugin {
    static volatile boolean on = false;

    @PluginMethod
    public void set(PluginCall call) {
        on = Boolean.TRUE.equals(call.getBoolean("on", false));
        call.resolve();
    }

    void fire() {
        notifyListeners("page", new JSObject());
    }
}
