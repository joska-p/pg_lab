import { ErrorAnnouncerProvider } from '@repo/ui/components/ErrorAnnouncerProvider';
import { createElement, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from './App.tsx';

import './style.css';

const appElement = document.querySelector<HTMLDivElement>('#app');

if (appElement) {
    createRoot(appElement).render(
        createElement(
            StrictMode,
            null,
            createElement(ErrorAnnouncerProvider, null, createElement(App)),
        ),
    );
}
