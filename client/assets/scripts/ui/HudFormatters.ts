/** Display formatters shared by HUD views. Pure functions, no engine dependency. */

export function formatCompactNumber(value: number): string {
    if (!Number.isFinite(value)) return '0';
    const sign = value < 0 ? '-' : '';
    const abs = Math.abs(value);
    if (abs >= 1000) {
        const scaled = abs / 1000;
        const digits = abs >= 10000 ? 1 : 2;
        const fixed = scaled.toFixed(digits).replace(/\.0+$/, '').replace(/(\.\d*[1-9])0+$/, '$1');
        return `${sign}${fixed}K`;
    }
    return `${sign}${Math.floor(abs)}`;
}

export function formatRatePerHour(pointsPerHour: number): string {
    return `${formatCompactNumber(pointsPerHour)}/时`;
}

export function formatRatio(current: number, capacity: number): string {
    const safeCurrent = Math.max(0, Math.floor(current));
    const safeCapacity = Math.max(0, Math.floor(capacity));
    return `${safeCurrent}/${safeCapacity}`;
}

export function formatGoalProgress(current: number, target: number, claimable: boolean): string {
    if (claimable) return '可领取';
    const safeTarget = Math.max(1, Math.floor(target));
    const safeCurrent = Math.min(Math.max(0, Math.floor(current)), safeTarget);
    return `${safeCurrent}/${safeTarget}`;
}

export function formatLevel(level: number): string {
    return `${Math.max(1, Math.floor(level))}`;
}
