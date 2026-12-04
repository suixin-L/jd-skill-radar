package io.github.jdskillradar.app;

import com.getcapacitor.BridgeActivity;
import android.os.Bundle;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle state) {
        registerPlugin(NotebookInboxPlugin.class);
        super.onCreate(state);
    }
}
