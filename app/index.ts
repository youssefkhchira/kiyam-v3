// The Signal Protocol SDK requires crypto.getRandomValues before any
// cryptographic module is initialized. Keep this as the first import.
import 'react-native-get-random-values';

import { registerRootComponent } from 'expo';
import App from './App';

registerRootComponent(App);
