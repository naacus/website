// jest-dom adds custom jest matchers for asserting on DOM nodes.
// allows you to do things like:
// expect(element).toHaveTextContent(/react/i)
// learn more: https://github.com/testing-library/jest-dom
import '@testing-library/jest-dom';
import 'jest-axe/extend-expect';

// React Router 7 uses TextEncoder/TextDecoder, which this jsdom lacks: use Node's.
if (typeof global.TextEncoder === 'undefined') {
	// eslint-disable-next-line global-require
	const { TextEncoder, TextDecoder } = require('util');
	global.TextEncoder = TextEncoder;
	global.TextDecoder = TextDecoder;
}

// Fluent UI 9.75+ calls crypto.getRandomValues, which this jsdom lacks: use Node's Web Crypto.
if (typeof window !== 'undefined' && !(window.crypto && typeof window.crypto.getRandomValues === 'function')) {
	// eslint-disable-next-line global-require
	const { webcrypto } = require('crypto');
	Object.defineProperty(window, 'crypto', { value: webcrypto, configurable: true });
}

if (typeof window !== 'undefined') {
	if (!window.performance) {
		Object.defineProperty(window, 'performance', {
			value: {},
			writable: true,
		});
	}

	if (typeof window.performance.getEntriesByType !== 'function') {
		window.performance.getEntriesByType = () => [];
	}

	if (typeof window.matchMedia !== 'function') {
		window.matchMedia = (query) => ({
			matches: false,
			media: query,
			onchange: null,
			addListener: () => {},
			removeListener: () => {},
			addEventListener: () => {},
			removeEventListener: () => {},
			dispatchEvent: () => false,
		});
	}
}
