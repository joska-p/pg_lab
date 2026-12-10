import type { ReactNode } from 'react';

interface LogDetail {
    label: string;
    value: ReactNode;
}

export interface CaptainLog {
    id: string;
    stardate: string;
    date: string;
    headingSuffix?: string;
    details: readonly LogDetail[];
    content: ReactNode;
}
