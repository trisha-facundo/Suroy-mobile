import { readFileSync } from 'node:fs';
import { compileFunction } from 'node:vm';
import ts from 'typescript';
import * as destinations from '../src/data/destinations.ts';

// Evaluate screen functions without starting Metro. Native views are opaque leaves.
export function screen(path, overrides = {}, expose = '') {
  const source = readFileSync(new URL('../src/' + path, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source + (expose ? '\nexport { ' + expose + ' };' : ''), {
    fileName: path,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  });
  const jsx = (type, props) => ({ type, props });
  const modules = {
    'react/jsx-runtime': { jsx, jsxs: jsx },
    react: {
      useState: value => [value, () => {}], useRef: current => ({ current }),
      useCallback: fn => fn, useEffect: () => {}, createContext: () => 'Context',
      ...overrides.react,
    },
    'react-native': {
      StyleSheet: { create: styles => styles }, Platform: { OS: 'android' },
      useWindowDimensions: () => ({ width: 360 }), FlatList: 'FlatList',
    },
    'expo-router': { Stack: { Protected: 'Protected', Screen: 'Screen' } },
    'expo-splash-screen': { preventAutoHideAsync() {} },
    'expo-router/ui': { TabTrigger: 'Trigger' },
    'react-native-safe-area-context': { useSafeAreaInsets: () => ({}) },
    'react-native-reanimated': { useReducedMotion: () => false },
    '@/components/withScreenTransition': { withScreenTransition: fn => fn },
    '@/constants/theme': { SuroyColors: {}, SuroyLayout: {}, SuroyPrimaryButton: {}, SuroyType: { caption: {} } },
    '@/constants/suroy-visuals': { suroyVisuals: {} },
    '@/data/destinations': destinations,
    '@/hooks/trip-context': { useTrips: () => ({ trips: [] }) },
  };
  const exports = {};
  const load = name => name === 'react' ? modules.react : overrides[name] ?? modules[name] ?? {};
  compileFunction(outputText, ['require', 'exports'], { filename: path })(load, exports);
  return exports;
}

export function nodes(tree) {
  if (Array.isArray(tree)) return tree.flatMap(nodes);
  if (!tree?.props) return [];
  return [tree, ...nodes(tree.props.children)];
}
