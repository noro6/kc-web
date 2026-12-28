import js from '@eslint/js';
import pluginVue from 'eslint-plugin-vue';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      'dist/**',
      '_legacy/**',
      'public/**',
      'node_modules/**',
      'playwright-report/**',
      'test-results/**',
      'src/classes/item/bonusData.ts',
      'src/lib/lang/Translations*.ts',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...pluginVue.configs['flat/recommended'],
  {
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
  },
  {
    files: ['**/*.vue'],
    languageOptions: {
      parserOptions: {
        parser: tseslint.parser,
        extraFileExtensions: ['.vue'],
      },
    },
  },
  {
    rules: {
      'max-len': 'off',
      'no-continue': 'off',
      'vue/multi-word-component-names': 'off',
      'vue/max-attributes-per-line': 'off',
      'vue/singleline-html-element-content-newline': 'off',
      'vue/html-self-closing': [
        'warn',
        {
          html: {
            void: 'always',
            normal: 'never',
            component: 'always',
          },
        },
      ],
    },
  },
  {
    // 共有資産・既存テストは既存コード由来の警告で CI を止めないよう緩和（計算ロジックの無闇な書き換え防止）
    files: ['src/classes/**/*.ts', 'src/lib/lang.ts', 'tests/**/*.ts'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unused-vars': 'off',
      '@typescript-eslint/ban-ts-comment': 'off',
      '@typescript-eslint/no-non-null-assertion': 'off',
      '@typescript-eslint/no-empty-object-type': 'off',
      '@typescript-eslint/no-unused-expressions': 'off',
      'no-empty': 'off',
      'no-param-reassign': 'off',
      'no-useless-escape': 'off',
      'prefer-const': 'off',
      'no-prototype-builtins': 'off',
      'no-case-declarations': 'off',
      'no-irregular-whitespace': 'off',
      'no-bitwise': 'off',
      'no-shadow-restricted-names': 'off',
      'no-constant-condition': 'off',
      'no-control-regex': 'off',
      'no-undef': 'off',
      'no-useless-assignment': 'off',
      'preserve-caught-error': 'off',
    },
  },
);
