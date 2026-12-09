import { createElement, Fragment } from 'react';
import type { EmailNode as ReactEmailNode } from '@react-email/editor/core';

import {
  REPEAT_ATTRIBUTE,
  REPEAT_BODY_ATTRIBUTE,
} from '../events/built-in/default-templates/repeat';
import {
  isVariableFormat,
  toLiquidExpression,
  toLiquidLoop,
} from './variable-format';

export const UNSET_VARIABLE_LABEL = 'Choose a variable';

const variableExpression = (attrs: Record<string, unknown> | undefined) => {
  const key = typeof attrs?.key === 'string' ? attrs.key.trim() : '';

  if (!key) {
    return '';
  }

  const format = isVariableFormat(attrs?.format) ? attrs.format : 'text';
  const currencySource =
    typeof attrs?.currencySource === 'string'
      ? attrs.currencySource
      : undefined;

  return toLiquidExpression(key, format, { currencySource });
};

export const styleFromCss = (css: unknown): Record<string, string> => {
  if (typeof css !== 'string' || !css.trim()) {
    return {};
  }

  return Object.fromEntries(
    css
      .split(';')
      .map((declaration) => {
        const index = declaration.indexOf(':');

        if (index < 0) {
          return null;
        }

        const property = declaration.slice(0, index).trim();
        const value = declaration.slice(index + 1).trim();

        return property && value
          ? [
              property.replace(/-([a-z])/g, (_, letter: string) =>
                letter.toUpperCase(),
              ),
              value,
            ]
          : null;
      })
      .filter((entry): entry is [string, string] => entry !== null),
  );
};

/** Build the server serializer node using the editor package's ESM export. */
export const createVariableEmailNode = (EmailNode: typeof ReactEmailNode) =>
  EmailNode.create({
    name: 'variable',
    group: 'inline',
    inline: true,
    atom: true,
    selectable: true,

    addAttributes() {
      return {
        key: {
          default: null,
          parseHTML: (element: HTMLElement) =>
            element.getAttribute('data-variable'),
          renderHTML: (attributes: Record<string, unknown>) => ({
            'data-variable': attributes.key,
          }),
        },
        format: {
          default: 'text',
          parseHTML: (element: HTMLElement) =>
            element.getAttribute('data-format') ?? 'text',
          renderHTML: (attributes: Record<string, unknown>) => ({
            'data-format': attributes.format,
          }),
        },
        currencySource: {
          default: null,
          parseHTML: (element: HTMLElement) =>
            element.getAttribute('data-currency-source'),
          renderHTML: (attributes: Record<string, unknown>) =>
            attributes.currencySource
              ? { 'data-currency-source': attributes.currencySource }
              : {},
        },
        style: {
          default: '',
          parseHTML: (element: HTMLElement) =>
            element.getAttribute('style') ?? '',
          renderHTML: (attributes: Record<string, unknown>) =>
            attributes.style ? { style: attributes.style } : {},
        },
      };
    },

    parseHTML() {
      return [{ tag: 'span[data-variable]' }];
    },

    renderHTML({ node, HTMLAttributes }) {
      return [
        'span',
        { ...HTMLAttributes, class: 'email-template-variable' },
        variableExpression(node.attrs) || UNSET_VARIABLE_LABEL,
      ];
    },

    renderText({ node }) {
      return variableExpression(node.attrs);
    },

    renderToReactEmail({ node }) {
      const expression = variableExpression(node.attrs);
      const style = styleFromCss(node.attrs?.style);

      return expression && Object.keys(style).length
        ? createElement('span', { style }, expression)
        : expression;
    },
  });

/** Build the server serializer node using the editor package's ESM export. */
export const createRepeatEmailNode = (EmailNode: typeof ReactEmailNode) =>
  EmailNode.create({
    name: 'repeat',
    group: 'block',
    content: 'block+',
    isolating: true,
    defining: true,

    addAttributes() {
      return {
        source: {
          default: null,
          parseHTML: (element: HTMLElement) =>
            element.getAttribute(REPEAT_ATTRIBUTE),
          renderHTML: (attributes: Record<string, unknown>) => ({
            [REPEAT_ATTRIBUTE]: attributes.source,
          }),
        },
      };
    },

    parseHTML() {
      return [
        {
          tag: `div[${REPEAT_ATTRIBUTE}]`,
          priority: 1000,
          contentElement: (element: HTMLElement) =>
            element.querySelector<HTMLElement>(
              `:scope > [${REPEAT_BODY_ATTRIBUTE}]`,
            ) ?? element,
        },
      ];
    },

    renderHTML({ HTMLAttributes }) {
      return [
        'div',
        HTMLAttributes,
        ['div', { [REPEAT_BODY_ATTRIBUTE]: '' }, 0],
      ];
    },

    renderToReactEmail({ node, children }) {
      const source =
        typeof node.attrs?.source === 'string' ? node.attrs.source.trim() : '';

      if (!source) {
        return createElement(Fragment, null, children);
      }

      const { open, close } = toLiquidLoop(source);

      return createElement(
        'div',
        { [REPEAT_ATTRIBUTE]: source },
        open,
        createElement('div', { [REPEAT_BODY_ATTRIBUTE]: '' }, children),
        close,
      );
    },
  });
