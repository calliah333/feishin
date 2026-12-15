import { QueryClient } from '@tanstack/react-query';

import { queryKeys } from '/@/renderer/api/query-keys';
import {
    InfiniteLoaderCacheData,
    infiniteLoaderDataQueryKey,
} from '/@/renderer/components/item-list/helpers/item-list-infinite-loader';
import {
    DeletePlaylistArgs,
    LibraryItem,
    Playlist,
    PlaylistListResponse,
} from '/@/shared/types/domain-types';

export interface PreviousQueryData {
    data: unknown;
    queryKey: readonly unknown[];
}

export const applyDeletePlaylistOptimisticUpdates = (
    queryClient: QueryClient,
    variables: DeletePlaylistArgs,
): PreviousQueryData[] => {
    const previousQueries: PreviousQueryData[] = [];
    const playlistId = variables.query.id;

    // Update detail query - remove it
    const detailQueryKey = queryKeys.playlists.detail(
        variables.apiClientProps.serverId,
        playlistId,
    );

    const detailQueries = queryClient.getQueriesData({
        exact: false,
        queryKey: detailQueryKey,
    });

    if (detailQueries.length) {
        detailQueries.forEach(([queryKey, data]) => {
            if (data) {
                previousQueries.push({ data, queryKey });
                queryClient.setQueryData(queryKey, undefined);
            }
        });
    }

    // Update list queries - remove the playlist from items
    const listQueryKey = queryKeys.playlists.list(variables.apiClientProps.serverId);

    const listQueries = queryClient.getQueriesData({
        exact: false,
        queryKey: listQueryKey,
    });

    if (listQueries.length) {
        listQueries.forEach(([queryKey, data]) => {
            if (data) {
                previousQueries.push({ data, queryKey });
                queryClient.setQueryData(queryKey, (prev: PlaylistListResponse | undefined) => {
                    if (prev) {
                        return {
                            ...prev,
                            items: prev.items.filter((item: Playlist) => item.id !== playlistId),
                            totalRecordCount: Math.max(
                                0,
                                (prev.totalRecordCount || prev.items.length) - 1,
                            ),
                        };
                    }

                    return prev;
                });
            }
        });
    }

    // Update count queries - decrement playlist count
    const countQueryKey = queryKeys.playlists.count(variables.apiClientProps.serverId);

    const countQueries = queryClient.getQueriesData({
        exact: false,
        queryKey: countQueryKey,
    });

    if (countQueries.length) {
        countQueries.forEach(([queryKey, data]) => {
            if (typeof data === 'number') {
                previousQueries.push({ data, queryKey });
                queryClient.setQueryData(queryKey, (prev: number | undefined) => {
                    if (typeof prev === 'number') {
                        return Math.max(0, prev - 1);
                    }

                    return prev;
                });
            }
        });
    }

    // Update infinite loader queries - remove the playlist and shift subsequent indices
    const infiniteLoaderQueryKey = infiniteLoaderDataQueryKey(
        variables.apiClientProps.serverId,
        LibraryItem.PLAYLIST,
    );

    const infiniteLoaderQueries = queryClient.getQueriesData({
        exact: false,
        queryKey: infiniteLoaderQueryKey,
    });

    if (infiniteLoaderQueries.length) {
        infiniteLoaderQueries.forEach(([queryKey, data]) => {
            if (data) {
                previousQueries.push({ data, queryKey });
                queryClient.setQueryData(queryKey, (prev: InfiniteLoaderCacheData | undefined) => {
                    if (
                        !prev ||
                        !(prev.dataMap instanceof Map) ||
                        !(prev.idToIndexMap instanceof Map)
                    ) {
                        return prev;
                    }

                    const deletedIndex = prev.idToIndexMap.get(playlistId);
                    if (deletedIndex === undefined) {
                        return prev;
                    }

                    const nextDataMap = new Map<number, unknown>();
                    const nextIdToIndexMap = new Map<string, number>();

                    prev.dataMap.forEach((item, index) => {
                        if (index === deletedIndex) {
                            return;
                        }
                        const nextIndex = index > deletedIndex ? index - 1 : index;
                        nextDataMap.set(nextIndex, item);
                        if (item && typeof item === 'object' && 'id' in item) {
                            nextIdToIndexMap.set(String((item as { id: unknown }).id), nextIndex);
                        }
                    });

                    return {
                        ...prev,
                        dataMap: nextDataMap,
                        idToIndexMap: nextIdToIndexMap,
                        version: prev.version + 1,
                    };
                });
            }
        });
    }

    // Update songList query - remove it
    const songListQueryKey = queryKeys.playlists.songList(
        variables.apiClientProps.serverId,
        playlistId,
    );

    const songListQueries = queryClient.getQueriesData({
        exact: false,
        queryKey: songListQueryKey,
    });

    if (songListQueries.length) {
        songListQueries.forEach(([queryKey, data]) => {
            if (data) {
                previousQueries.push({ data, queryKey });
                queryClient.setQueryData(queryKey, undefined);
            }
        });
    }

    return previousQueries;
};

export const restorePlaylistQueryData = (
    queryClient: QueryClient,
    previousQueries: PreviousQueryData[],
): void => {
    previousQueries.forEach(({ data, queryKey }) => {
        queryClient.setQueryData(queryKey, data);
    });
};
