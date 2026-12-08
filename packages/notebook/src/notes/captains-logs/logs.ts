import type { ReactNode } from 'react';

import { log2026089 } from './logs/stardate-2026-089';
import { log2026186 } from './logs/stardate-2026-186';
import { log2026187 } from './logs/stardate-2026-187';
import { log2026188 } from './logs/stardate-2026-188';
import { log2026231 } from './logs/stardate-2026-231';
import { log2026235 } from './logs/stardate-2026-235';
import { log2026238 } from './logs/stardate-2026-238';
import { log2026239 } from './logs/stardate-2026-239';
import { log2026240 } from './logs/stardate-2026-240';
import { log2026241 } from './logs/stardate-2026-241';
import { log2026242 } from './logs/stardate-2026-242';
import { log2026248 } from './logs/stardate-2026-248';
import { log2026264 } from './logs/stardate-2026-264';
import { log2026265 } from './logs/stardate-2026-265';
import { log2026272 } from './logs/stardate-2026-272';
import { log2026296 } from './logs/stardate-2026-296';
import { log2026298 } from './logs/stardate-2026-298';
import { log2026299 } from './logs/stardate-2026-299';
import { log2026306 } from './logs/stardate-2026-306';
import { log2026307 } from './logs/stardate-2026-307';
import { log2026308 } from './logs/stardate-2026-308';
import { log2026309 } from './logs/stardate-2026-309';
import { log2026312 } from './logs/stardate-2026-312';
import { log2026315 } from './logs/stardate-2026-315';
import { log2026317 } from './logs/stardate-2026-317';
import { log2026319 } from './logs/stardate-2026-319';
import { log2026321 } from './logs/stardate-2026-321';
import { log2026325 } from './logs/stardate-2026-325';
import { log2026327 } from './logs/stardate-2026-327';
import { log2026328 } from './logs/stardate-2026-328';
import { log2026329 } from './logs/stardate-2026-329';
import { log2026330 } from './logs/stardate-2026-330';
import { log2026331 } from './logs/stardate-2026-331';
import { log2026333 } from './logs/stardate-2026-333';
import { log2026334 } from './logs/stardate-2026-334';
import { log2026336 } from './logs/stardate-2026-336';
import { log2026342 } from './logs/stardate-2026-342';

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
/** Chronological order is the canonical order, used to derive days between entries. */
export const CAPTAIN_LOGS: readonly CaptainLog[] = [
    log2026089,
    log2026186,
    log2026187,
    log2026188,
    log2026231,
    log2026235,
    log2026238,
    log2026239,
    log2026240,
    log2026241,
    log2026242,
    log2026248,
    log2026264,
    log2026265,
    log2026272,
    log2026296,
    log2026298,
    log2026299,
    log2026306,
    log2026307,
    log2026308,
    log2026309,
    log2026312,
    log2026315,
    log2026317,
    log2026319,
    log2026321,
    log2026325,
    log2026327,
    log2026328,
    log2026329,
    log2026330,
    log2026331,
    log2026333,
    log2026334,
    log2026336,
    log2026342,
];

export function sortedLogs(): readonly CaptainLog[] {
    return [...CAPTAIN_LOGS].sort((a, b) => b.date.localeCompare(a.date));
}
