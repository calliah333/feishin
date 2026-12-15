import {
    PersistedClient,
    Persister,
    PersistQueryClientProvider,
} from '@tanstack/react-query-persist-client';
import { del, get, set } from 'idb-keyval';
import { createRoot } from 'react-dom/client';

import { changeLanguage } from '/@/i18n/i18n';
import { App } from '/@/renderer/app';
import { queryClient } from '/@/renderer/lib/react-query';
import { useSettingsStore } from '/@/renderer/store';

function createIDBPersister(idbValidKey: IDBValidKey = 'reactQuery') {
    return {
        persistClient: async (client: PersistedClient) => {
            await set(idbValidKey, client);
        },
        removeClient: async () => {
            await del(idbValidKey);
        },
        restoreClient: async () => {
            return await get<PersistedClient>(idbValidKey);
        },
    } as Persister;
}

const indexedDbPersister = createIDBPersister('feishin');

const render = () =>
    createRoot(document.getElementById('root')!).render(
        <PersistQueryClientProvider
            client={queryClient}
            persistOptions={{
                buster: 'feishin',
                dehydrateOptions: {
                    shouldDehydrateQuery: (query) => {
                        const isSuccess = query.state.status === 'success';
                        const isLyricsQueryKey =
                            query.queryKey.includes('song') &&
                            query.queryKey.includes('lyrics') &&
                            query.queryKey.includes('select');

                        return isSuccess && isLyricsQueryKey;
                    },
                },
                hydrateOptions: {
                    defaultOptions: {
                        queries: {
                            gcTime: Infinity,
                        },
                    },
                },
                maxAge: Infinity,
                persister: indexedDbPersister,
            }}
        >
            <App />
        </PersistQueryClientProvider>,
    );

// Load the saved locale chunk first so non-English users don't see an English first paint.
changeLanguage(useSettingsStore.getState().general.language).catch(console.error).finally(render);
