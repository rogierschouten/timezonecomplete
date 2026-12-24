import stylistic from "@stylistic/eslint-plugin";
import tseslint from "typescript-eslint";

export default tseslint.config({
	files: ["src/**/*.ts"],
	linterOptions: {
		reportUnusedDisableDirectives: "error"
	},
	languageOptions: {
		parser: tseslint.parser
	},
	plugins: {
		"@stylistic": stylistic,
		"@typescript-eslint": tseslint.plugin
	},
	rules: {
		// correctness
		"@typescript-eslint/adjacent-overload-signatures": "error",
		"@typescript-eslint/no-empty-object-type": "error",
		"@typescript-eslint/no-misused-new": "error",
		"@typescript-eslint/no-namespace": "error",
		"@typescript-eslint/no-unsafe-function-type": "error",
		"@typescript-eslint/no-unused-expressions": "error",
		"@typescript-eslint/no-wrapper-object-types": "error",
		"@typescript-eslint/triple-slash-reference": "error",
		"curly": "error",
		"eqeqeq": ["error", "always", { "null": "ignore" }],
		"guard-for-in": "error",
		"no-bitwise": "error",
		"no-caller": "error",
		"no-cond-assign": "error",
		"no-console": ["error", { allow: ["log", "warn", "error"] }],
		"no-debugger": "error",
		"no-empty": "error",
		"no-eval": "error",
		"no-new-wrappers": "error",
		"no-throw-literal": "error",
		"no-undef-init": "error",
		"no-unsafe-finally": "error",
		"no-unused-labels": "error",
		"radix": "error",
		"use-isnan": "error",

		// code style
		"@typescript-eslint/array-type": ["error", { "default": "array-simple" }],
		"@typescript-eslint/consistent-type-definitions": ["error", "interface"],
		"@typescript-eslint/naming-convention": [
			"error",
			{ selector: "variable", format: ["camelCase", "UPPER_CASE"], leadingUnderscore: "allow" },
			{ selector: "typeLike", format: ["PascalCase"] },
			{ selector: "interface", format: ["PascalCase"], custom: { regex: "^I[A-Z]", match: false } }
		],
		"@typescript-eslint/prefer-for-of": "error",
		"@typescript-eslint/prefer-function-type": "error",
		"dot-notation": "error",
		"no-var": "error",
		"object-shorthand": "error",
		"one-var": ["error", { initialized: "never", uninitialized: "never" }],
		"prefer-arrow-callback": "error",
		"prefer-const": "error",
		"sort-imports": ["error", { ignoreCase: true, ignoreDeclarationSort: true }],

		// formatting
		"@stylistic/arrow-parens": "error",
		"@stylistic/brace-style": ["error", "1tbs", { allowSingleLine: true }],
		"@stylistic/keyword-spacing": "error",
		"@stylistic/max-len": ["error", { code: 140, tabWidth: 1 }],
		"@stylistic/new-parens": "error",
		"@stylistic/no-trailing-spaces": "error",
		"@stylistic/quote-props": ["error", "consistent-as-needed"],
		"@stylistic/quotes": ["error", "double", { avoidEscape: true }],
		"@stylistic/semi": "error",
		"@stylistic/space-before-blocks": "error",
		"@stylistic/space-before-function-paren": ["error", { anonymous: "ignore", named: "never", asyncArrow: "always" }],
		"@stylistic/space-infix-ops": "error",
		"@stylistic/spaced-comment": ["error", "always", { block: { balanced: true, exceptions: ["*"] } }],
		"@stylistic/type-annotation-spacing": "error",
		"@stylistic/no-mixed-spaces-and-tabs": ["error", "smart-tabs"]
	}
});
