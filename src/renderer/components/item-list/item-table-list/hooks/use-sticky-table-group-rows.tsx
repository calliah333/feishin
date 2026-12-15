import { useInView } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';

import { useWindowSettings } from '/@/renderer/store/settings.store';
import { Platform } from '/@/shared/types/types';

export interface GroupRowInfo {
    groupIndex: number;
    rowIndex: number;
}

export const useStickyTableGroupRows = ({
    containerRef,
    enabled,
    getRowHeight,
    groups,
    headerHeight,
    mainGridRef,
    shouldShowStickyHeader,
    stickyHeaderTop,
}: {
    containerRef: React.RefObject<HTMLDivElement | null>;
    enabled: boolean;
    getRowHeight: (index: number) => number;
    groups?: Array<{ itemCount: number }>;
    headerHeight: number;
    mainGridRef: React.RefObject<HTMLDivElement | null>;
    shouldShowStickyHeader?: boolean;
    stickyHeaderTop?: number;
}) => {
    const { windowBarStyle } = useWindowSettings();
    const [stickyGroupIndex, setStickyGroupIndex] = useState<null | number>(null);

    const topMargin =
        windowBarStyle === Platform.WINDOWS || windowBarStyle === Platform.MACOS
            ? '-130px'
            : '-100px';

    const isTableInView = useInView(containerRef, {
        margin: `${topMargin} 0px 0px 0px`,
    });

    const stickyTop = useMemo(() => {
        // If sticky header is showing, position group row below it with 1px offset to avoid conflict
        // Otherwise, use the base sticky position
        if (shouldShowStickyHeader && stickyHeaderTop !== undefined) {
            return stickyHeaderTop + headerHeight + 1;
        }
        return windowBarStyle === Platform.WINDOWS || windowBarStyle === Platform.MACOS ? 95 : 65;
    }, [windowBarStyle, shouldShowStickyHeader, stickyHeaderTop, headerHeight]);

    // Precompute group row positions in a single O(N) pass so scroll updates are O(log G)
    const groupRowPositions = useMemo(() => {
        if (!groups || groups.length === 0) {
            return [];
        }

        const positions: Array<{ groupIndex: number; groupRowHeight: number; rowTop: number }> = [];
        let cumulativeDataIndex = 0;
        const headerOffset = 1; // Assuming header is enabled
        let runningTop = headerHeight;
        let currentRow = 0;

        groups.forEach((group, groupIndex) => {
            const groupHeaderIndex = headerOffset + cumulativeDataIndex + groupIndex;
            while (currentRow < groupHeaderIndex) {
                runningTop += getRowHeight(currentRow);
                currentRow++;
            }
            const groupRowHeight = getRowHeight(groupHeaderIndex);
            positions.push({
                groupIndex,
                groupRowHeight,
                rowTop: runningTop,
            });
            cumulativeDataIndex += group.itemCount;
        });

        return positions;
    }, [groups, getRowHeight, headerHeight]);

    useEffect(() => {
        if (
            !enabled ||
            groupRowPositions.length === 0 ||
            !mainGridRef.current ||
            !containerRef.current
        ) {
            return;
        }

        // Get the actual scrollable grid element (first child of the container)
        const mainGridContainer = mainGridRef.current;
        const mainGrid = mainGridContainer.childNodes[0] as HTMLDivElement | null;

        if (!mainGrid) {
            return;
        }

        const updateStickyGroup = (event?: Event) => {
            if (event && event.type === 'scroll' && event.target !== mainGrid) {
                if (
                    event.target &&
                    event.target !== document &&
                    event.target !== window &&
                    containerRef.current &&
                    !(event.target as Node).contains(containerRef.current)
                ) {
                    return;
                }
            }

            const scrollTop = mainGrid.scrollTop || 0;
            const containerRect = containerRef.current?.getBoundingClientRect();

            if (!containerRect) {
                return;
            }

            const containerTop = containerRect.top;
            const baseStickyPosition = stickyTop;

            // Binary search for the last group whose rowViewportTop <= baseStickyPosition + groupRowHeight
            let low = 0;
            let high = groupRowPositions.length - 1;
            let targetGroupIndex: null | number = null;

            while (low <= high) {
                const mid = (low + high) >> 1;
                const { groupIndex, groupRowHeight, rowTop } = groupRowPositions[mid];
                const rowViewportTop = containerTop + rowTop - scrollTop;
                const stickyPosition = baseStickyPosition + groupRowHeight;

                if (rowViewportTop <= stickyPosition) {
                    targetGroupIndex = groupIndex;
                    low = mid + 1;
                } else {
                    high = mid - 1;
                }
            }

            setStickyGroupIndex((prev) => {
                if (prev !== targetGroupIndex) {
                    return targetGroupIndex;
                }
                return prev;
            });
        };

        updateStickyGroup();

        mainGrid.addEventListener('scroll', updateStickyGroup, { passive: true });
        window.addEventListener('scroll', updateStickyGroup, { capture: true, passive: true });
        window.addEventListener('resize', updateStickyGroup);

        return () => {
            mainGrid.removeEventListener('scroll', updateStickyGroup);
            window.removeEventListener('scroll', updateStickyGroup, true);
            window.removeEventListener('resize', updateStickyGroup);
        };
    }, [enabled, groupRowPositions, mainGridRef, containerRef, stickyTop]);

    const shouldShowStickyGroupRow = useMemo(() => {
        return enabled && stickyGroupIndex !== null && isTableInView;
    }, [enabled, stickyGroupIndex, isTableInView]);

    return {
        shouldShowStickyGroupRow,
        stickyGroupIndex,
        stickyTop,
    };
};
