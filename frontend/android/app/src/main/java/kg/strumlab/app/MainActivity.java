package kg.strumlab.app;

import android.os.Bundle;
import android.view.KeyEvent;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.PluginHandle;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(PageKeysPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }

    // Пока включена «Педаль»: громкость не меняется, а листает песню (пульты для селфи шлют «громкость +»).
    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        int k = e.getKeyCode();
        if (PageKeysPlugin.on && (k == KeyEvent.KEYCODE_VOLUME_UP || k == KeyEvent.KEYCODE_VOLUME_DOWN)) {
            if (e.getAction() == KeyEvent.ACTION_DOWN && e.getRepeatCount() == 0) {
                PluginHandle h = bridge != null ? bridge.getPlugin("PageKeys") : null;
                if (h != null) ((PageKeysPlugin) h.getInstance()).fire();
            }
            return true;
        }
        return super.dispatchKeyEvent(e);
    }
}
