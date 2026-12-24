import { mobxReactivityAdapter } from '@loyc/hydral/mobx';
import { c, initUi, MessageBoxProvider } from '@loyc/hydral/react';
import { nativeHead } from '@loyc/hydral-native';
import { KeyboardAvoidingView, ScrollView, StatusBar } from 'react-native';

import { DemoPage } from '../src/DemoPage';

initUi({ heads: nativeHead, reactivity: mobxReactivityAdapter });

// The app draws behind the system bars (edge to edge), so it must keep its fields clear of the soft
// keyboard itself
export default function App() {
    return (
        <MessageBoxProvider>
            <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
                <ScrollView contentContainerStyle={{ padding: 16, paddingTop: (StatusBar.currentHeight ?? 40) + 16 }}
                            keyboardShouldPersistTaps="handled">
                    {/* --h-background is the color of the window behind the widgets, from the Android theme */}
                    <c.Div style={{ '--h-background': '#fafafa' }}><DemoPage/></c.Div>
                </ScrollView>
            </KeyboardAvoidingView>
        </MessageBoxProvider>
    );
}
