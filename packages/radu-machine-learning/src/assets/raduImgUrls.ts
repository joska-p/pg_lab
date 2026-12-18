const modules = import.meta.glob('../assets/radu-img/*.svg', {
    eager: true,
    query: '?url',
    import: 'default',
});

export const raduImgUrlById: Record<number, string> = Object.fromEntries(
    Object.entries(modules).map(([path, url]) => {
        const match = /\/(?<id>\d+)\.svg$/u.exec(path);
        const id = match?.groups?.['id'] ? Number(match.groups?.['id']) : Number.NaN;

        return [id, url];
    }),
);
