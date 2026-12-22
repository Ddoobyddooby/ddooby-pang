import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      'dist/',
      'coverage/',
      'android/',
      '.omc/',
      '.playwright-mcp/',
      // npm run server:shared가 만드는 파일
      'supabase/functions/_shared/',
    ],
  },
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['*.config.{js,ts}'],
    languageOptions: { globals: globals.node },
  },
  // core는 순수 TS: 렌더러, DOM, 비결정적 랜덤에 의존하지 않는다 (PLAN 1, 3절)
  {
    files: ['src/core/**/*.ts'],
    languageOptions: { globals: {} },
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [{ name: 'phaser', message: 'core는 Phaser를 import하지 않는다.' }],
          patterns: [
            {
              group: ['@capacitor/*'],
              message: '네이티브 기능(Capacitor)은 scenes(와 W4-08의 storage)에서만 쓴다.',
            },
            {
              group: ['**/view', '**/view/**', '**/scenes', '**/scenes/**'],
              message: 'core는 view / scenes에 의존하지 않는다.',
            },
            {
              group: ['**/modes/**', '**/data/**', '**/storage/**'],
              message: 'core는 다른 계층에 의존하지 않는다.',
            },
          ],
        },
      ],
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: '랜덤은 core/rng.ts의 seed RNG만 쓴다.' },
      ],
      'no-restricted-globals': [
        'error',
        { name: 'window', message: 'core에서 DOM을 쓰지 않는다.' },
        { name: 'document', message: 'core에서 DOM을 쓰지 않는다.' },
      ],
    },
  },
  // modes도 core처럼 순수 TS: core와 config에만 의존한다 (PLAN 5절).
  // 스테이지 타입(StageDef, Goal)만 data에서 `import type`으로 가져올 수 있다
  {
    files: ['src/modes/**/*.ts'],
    languageOptions: { globals: {} },
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          paths: [{ name: 'phaser', message: 'modes는 Phaser를 import하지 않는다.' }],
          patterns: [
            {
              group: ['@capacitor/*'],
              message: '네이티브 기능(Capacitor)은 scenes(와 W4-08의 storage)에서만 쓴다.',
            },
            {
              group: ['**/view', '**/view/**', '**/scenes', '**/scenes/**'],
              message: 'modes는 view / scenes에 의존하지 않는다.',
            },
            {
              group: ['**/storage/**'],
              message: 'modes는 core와 config에만 의존한다.',
            },
            {
              group: ['**/data/**'],
              allowTypeImports: true,
              message: 'modes는 data에서 타입만 가져온다 (import type).',
            },
          ],
        },
      ],
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: '랜덤은 core/rng.ts의 seed RNG만 쓴다.' },
      ],
      'no-restricted-globals': [
        'error',
        { name: 'window', message: 'modes에서 DOM을 쓰지 않는다.' },
        { name: 'document', message: 'modes에서 DOM을 쓰지 않는다.' },
      ],
    },
  },
  // replay는 서버 번들(supabase/functions/_shared/replay.js)에 들어가므로 modes처럼 순수 TS:
  // core·modes와 보드 JSON에만 의존한다 (PLAN2 6.4)
  {
    files: ['src/replay/**/*.ts'],
    languageOptions: { globals: {} },
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [{ name: 'phaser', message: 'replay는 Phaser를 import하지 않는다.' }],
          patterns: [
            {
              group: ['@capacitor/*', '@supabase/*'],
              message: 'replay는 서버 번들에 들어간다. 외부 패키지를 쓰지 않는다.',
            },
            {
              group: ['**/view', '**/view/**', '**/scenes', '**/scenes/**'],
              message: 'replay는 view / scenes에 의존하지 않는다.',
            },
            {
              group: ['**/data/**', '**/storage/**', '**/online/**'],
              message: 'replay는 core·modes에만 의존한다.',
            },
          ],
        },
      ],
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: '랜덤은 core/rng.ts의 seed RNG만 쓴다.' },
      ],
      'no-restricted-globals': [
        'error',
        { name: 'window', message: 'replay에서 DOM을 쓰지 않는다.' },
        { name: 'document', message: 'replay에서 DOM을 쓰지 않는다.' },
        { name: 'fetch', message: 'replay는 네트워크를 쓰지 않는다.' },
      ],
    },
  },
  // data도 순수 TS: core와 config에만 의존한다 (PLAN 7.1)
  {
    files: ['src/data/**/*.ts'],
    languageOptions: { globals: {} },
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [{ name: 'phaser', message: 'data는 Phaser를 import하지 않는다.' }],
          patterns: [
            {
              group: ['@capacitor/*'],
              message: '네이티브 기능(Capacitor)은 scenes(와 W4-08의 storage)에서만 쓴다.',
            },
            {
              group: ['**/view', '**/view/**', '**/scenes', '**/scenes/**'],
              message: 'data는 view / scenes에 의존하지 않는다.',
            },
            {
              group: ['**/modes/**', '**/storage/**'],
              message: 'data는 core와 config에만 의존한다.',
            },
          ],
        },
      ],
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: '랜덤은 core/rng.ts의 seed RNG만 쓴다.' },
      ],
      'no-restricted-globals': [
        'error',
        { name: 'window', message: 'data에서 DOM을 쓰지 않는다.' },
        { name: 'document', message: 'data에서 DOM을 쓰지 않는다.' },
        { name: 'fetch', message: 'fetch는 data/stageLoader.ts만 쓴다 (W3-02).' },
      ],
    },
  },
  // stageLoader.ts만 fetch를 허용한다 (DOM 제한은 그대로)
  {
    files: ['src/data/stageLoader.ts'],
    languageOptions: { globals: { fetch: 'readonly' } },
    rules: {
      'no-restricted-globals': [
        'error',
        { name: 'window', message: 'data에서 DOM을 쓰지 않는다.' },
        { name: 'document', message: 'data에서 DOM을 쓰지 않는다.' },
      ],
    },
  },
  // storage도 순수 규칙에 가깝게: Phaser·화면·전역 저장소에 의존하지 않는다. localStorage는 BootScene이 넘겨준다
  {
    files: ['src/storage/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [{ name: 'phaser', message: 'storage는 Phaser를 import하지 않는다.' }],
          patterns: [
            {
              group: ['**/view', '**/view/**', '**/scenes', '**/scenes/**'],
              message: 'storage는 view / scenes에 의존하지 않는다.',
            },
          ],
        },
      ],
      'no-restricted-globals': [
        'error',
        { name: 'window', message: 'storage는 전역을 직접 만지지 않는다. BootScene이 넘겨준다.' },
        { name: 'document', message: 'storage에서 DOM을 쓰지 않는다.' },
        { name: 'localStorage', message: 'localStorage는 BootScene이 어댑터에 넘겨준다.' },
      ],
    },
  },
  // online은 Supabase 연결만 맡는다: 게임 계층(core·view·scenes 등)과 Phaser를 모른다 (PLAN2 6.3)
  {
    files: ['src/online/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [{ name: 'phaser', message: 'online은 Phaser를 import하지 않는다.' }],
          patterns: [
            {
              group: ['@capacitor/*'],
              message: '네이티브 기능(Capacitor)은 scenes(와 W4-08의 storage)에서만 쓴다.',
            },
            {
              group: [
                '**/core',
                '**/core/**',
                '**/view',
                '**/view/**',
                '**/scenes',
                '**/scenes/**',
                '**/modes/**',
                '**/data/**',
                '**/storage/**',
                '**/config',
                '**/replay/*',
                '!**/replay/coreVersion',
              ],
              message:
                'online은 다른 게임 계층에 의존하지 않는다 (scenes → online). replay는 coreVersion만.',
            },
          ],
        },
      ],
    },
  },
  // voice는 마이크 녹음과 디코딩만 맡는다: 게임 계층과 Phaser를 모른다 (V3-01)
  {
    files: ['src/voice/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [{ name: 'phaser', message: 'voice는 Phaser를 import하지 않는다.' }],
          patterns: [
            {
              group: ['@capacitor/*'],
              message: '네이티브 기능(Capacitor)은 scenes(와 W4-08의 storage)에서만 쓴다.',
            },
            {
              group: [
                '**/core',
                '**/core/**',
                '**/modes/**',
                '**/data/**',
                '**/storage/**',
                '**/online',
                '**/online/**',
                '**/replay/**',
                '**/view',
                '**/view/**',
                '**/scenes',
                '**/scenes/**',
                '**/config',
              ],
              message: 'voice는 다른 게임 계층에 의존하지 않는다. 값은 인자로 받는다.',
            },
          ],
        },
      ],
    },
  },
  // 서버와 같이 쓰는 닉네임 규칙은 bannedWords 말고는 import하지 않는다 (server:shared 번들)
  {
    files: ['src/online/nicknameRules.ts', 'src/online/bannedWords.ts'],
    languageOptions: { globals: {} },
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^(?!\\./bannedWords$)',
              message: '서버 번들에 들어가는 파일: bannedWords만 import한다.',
            },
          ],
        },
      ],
    },
  },
  prettier,
);
