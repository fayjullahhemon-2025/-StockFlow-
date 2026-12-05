import { describe, test, it, expect } from 'vitest';
import { escapeHtml, statusBadge, formatMoney, STATUS_BADGE } from '../js/ui.js';
import * as products from '../js/products.js';
import { emptyState } from '../js/storage.js';

describe('escapeHtml — XR-02 XSS protection', () => {
  it('should escape a script tag so it renders as text', () => {
    // Arrange
    const payload = '<script>alert("xss")</script>';
    // Act
    const safe = escapeHtml(payload);
    // Assert
    expect(safe).not.toContain('<');
    expect(safe).not.toContain('>');
    expect(safe).toContain('&lt;script&gt;');
  });

  it('should escape an img/onerror payload', () => {
    // Arrange
    const payload = '<img src=x onerror="alert(1)">';
    // Act
    const safe = escapeHtml(payload);
    // Assert
    expect(safe).not.toContain('<');
    expect(safe).not.toContain('>');
  });

  it('should neutralise quotes used to break out of attributes', () => {
    // Arrange
    const payload = '" onmouseover="alert(1)';
    // Act
    const safe = escapeHtml(payload);
    // Assert
    expect(safe).toContain('&quot;');
    expect(safe).not.toContain('" onmouseover');
  });

  it('should escape single quotes as well', () => {
    // Arrange
    const payload = "'; DROP TABLE products; --";
    // Act
    const safe = escapeHtml(payload);
    // Assert
    expect(safe).toContain('&#39;');
    expect(safe).not.toContain("';");
  });

  it('should handle null and undefined safely', () => {
    // Arrange / Act / Assert
    expect(escapeHtml(null)).toBe('');
    expect(escapeHtml(undefined)).toBe('');
  });

  it('should keep plain text unchanged', () => {
    // Arrange
    // Act / Assert
    expect(escapeHtml('Plain product name')).toBe('Plain product name');
  });

  it('should preserve the text content while escaping markup', () => {
    // Arrange — payload length grows with entities, text survives
    const payload = '<b>bold</b>';
    // Act
    const safe = escapeHtml(payload);
    // Assert
    expect(safe).toContain('&lt;b&gt;');
    expect(safe).toContain('bold');
  });
});

describe('statusBadge — escaped labels', () => {
  it('should escape a malicious status label', () => {
    // Arrange
    const payload = '<b>bold</b>';
    // Act
    const html = statusBadge(payload);
    // Assert
    expect(html).not.toContain('<b>');
    expect(html).toContain('&lt;b&gt;bold&lt;/b&gt;');
  });

  it('should render known statuses with their mapped classes', () => {
    // Arrange / Act / Assert
    expect(STATUS_BADGE['In Stock']).toBeTruthy();
    expect(statusBadge('In Stock')).toContain(STATUS_BADGE['In Stock']);
    expect(statusBadge('Cancelled')).toContain(STATUS_BADGE.Cancelled);
  });

  it('should fall back to a neutral style for unknown statuses', () => {
    // Arrange
    // Act
    const html = statusBadge('Something Weird');
    // Assert
    expect(html).toContain('bg-slate-500/20');
    expect(html).toContain('Something Weird');
  });
});

describe('formatMoney', () => {
  it('should format a number with two decimals', () => {
    // Arrange / Act / Assert
    expect(formatMoney(42.75)).toBe('42.75');
    expect(formatMoney(0)).toBe('0.00');
  });

  it('should treat null/undefined as 0', () => {
    // Arrange / Act / Assert
    expect(formatMoney(null)).toBe('0.00');
    expect(formatMoney(undefined)).toBe('0.00');
  });
});

describe('T7.13 — XSS through the service layer', () => {
  it('should accept a script-tag product name at the service layer (storage keeps raw)', () => {
    // Arrange
    const state = emptyState();
    // Act
    const res = products.createProduct(state, {
      name: '<script>alert(1)</script>', sku: 'XS-1', category: 'Cat', price: 0, stock: 0, lowStockThreshold: 0,
    });
    // Assert
    expect(res.ok).toBe(true);
  });

  it('should escape that name at the render boundary (escapeHtml guard)', () => {
    // Arrange
    const state = emptyState();
    const res = products.createProduct(state, {
      name: '<script>alert(1)</script>', sku: 'XS-1', category: 'Cat', price: 0, stock: 0, lowStockThreshold: 0,
    });
    // Act
    const rendered = escapeHtml(res.data.name);
    // Assert
    expect(rendered).toContain('&lt;script&gt;');
    expect(rendered).not.toContain('<script>');
  });
});

describe('invariant checklist XR-02', () => {
  it('should escape the bare script payload used in rules.md §9', () => {
    // Arrange / Act / Assert
    expect(escapeHtml('<script>')).toContain('&lt;');
  });
});
