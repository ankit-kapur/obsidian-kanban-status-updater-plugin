// Test setup file
// This file runs before each test suite

// Mock DOM APIs that might be used in tests
Object.defineProperty(global, 'document', {
  value: {
    querySelector: jest.fn(),
    querySelectorAll: jest.fn(() => []),
    createElement: jest.fn(() => ({
      classList: {
        contains: jest.fn(),
        add: jest.fn(),
        remove: jest.fn()
      },
      querySelector: jest.fn(),
      querySelectorAll: jest.fn(() => []),
      closest: jest.fn(),
      textContent: '',
      getAttribute: jest.fn(),
      setAttribute: jest.fn()
    }))
  },
  writable: true
});

Object.defineProperty(global, 'HTMLElement', {
  value: class MockHTMLElement {
    classList = {
      contains: jest.fn(),
      add: jest.fn(),
      remove: jest.fn()
    };
    querySelector = jest.fn();
    querySelectorAll = jest.fn(() => []);
    closest = jest.fn();
    textContent = '';
    getAttribute = jest.fn();
    setAttribute = jest.fn();
  },
  writable: true
});

// Mock MutationObserver
Object.defineProperty(global, 'MutationObserver', {
  value: class MockMutationObserver {
    constructor(public callback: Function) {}
    observe = jest.fn();
    disconnect = jest.fn();
  },
  writable: true
});

// Mock console methods to avoid noise in tests
global.console = {
  ...console,
  log: jest.fn(),
  warn: jest.fn(),
  error: jest.fn()
};
