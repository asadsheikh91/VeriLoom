export type SafeDbTarget = {
  host: string;
  port: string;
  database: string;
  schema: string;
};

export const getSafeDbTarget = (databaseUrl: string): SafeDbTarget | null => {
  try {
    const parsed = new URL(databaseUrl);
    return {
      host: parsed.hostname,
      port: parsed.port || '5432',
      database: parsed.pathname.replace(/^\//, ''),
      schema: parsed.searchParams.get('schema') || 'public'
    };
  } catch {
    return null;
  }
};
