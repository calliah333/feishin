import { t } from 'i18next';
import isElectron from 'is-electron';
import { useCallback, useEffect } from 'react';

import { useIsRadioActive, useRadioStore } from '/@/renderer/features/radio/hooks/use-radio-player';
import { usePlayerActions, useVolumeWheelStep } from '/@/renderer/store';
import { toast } from '/@/shared/components/toast/toast';

const mpvPlayer = isElectron() ? window.api.mpvPlayer : null;
const mpvPlayerListener = isElectron() ? window.api.mpvPlayerListener : null;

const toggleRadioPlayPause = () => {
    const radio = useRadioStore.getState();

    if (radio.isPlaying) {
        radio.actions.pause();
    } else if (radio.currentStreamUrl) {
        radio.actions.play();
    }
};

export const useMainPlayerListener = () => {
    const isRadioActive = useIsRadioActive();
    const volumeWheelStep = useVolumeWheelStep();
    const {
        decreaseVolume,
        increaseVolume,
        mediaAutoNext,
        mediaNext,
        mediaPause,
        mediaPlay,
        mediaPrevious,
        mediaSkipBackward,
        mediaSkipForward,
        mediaStop,
        mediaToggleMute,
        mediaTogglePlayPause,
        toggleRepeat,
        toggleShuffle,
    } = usePlayerActions();

    const handleMpvError = useCallback(
        (message: string) => {
            toast.error({
                id: 'mpv-error',
                message,
                title: t('error.playbackError') as string,
            });
            mediaPause();
            mpvPlayer!.pause();
        },
        [mediaPause],
    );

    useEffect(() => {
        if (!mpvPlayerListener) {
            return;
        }

        const unsubscribes = [
            mpvPlayerListener.rendererPlayPause(() => {
                if (!isRadioActive) {
                    mediaTogglePlayPause();
                    return;
                }

                toggleRadioPlayPause();
            }),

            mpvPlayerListener.rendererNext(() => {
                if (!isRadioActive) {
                    mediaNext(false);
                }
            }),

            mpvPlayerListener.rendererNextAlbum(() => {
                if (!isRadioActive) {
                    mediaNext(true);
                }
            }),

            mpvPlayerListener.rendererPrevious(() => {
                if (!isRadioActive) {
                    mediaPrevious(false);
                }
            }),

            mpvPlayerListener.rendererPreviousAlbum(() => {
                if (!isRadioActive) {
                    mediaPrevious(true);
                }
            }),

            mpvPlayerListener.rendererPlay(() => {
                if (!isRadioActive) {
                    mediaPlay();
                } else {
                    const radio = useRadioStore.getState();
                    if (radio.currentStreamUrl) {
                        radio.actions.play();
                    }
                }
            }),

            mpvPlayerListener.rendererPause(() => {
                if (!isRadioActive) {
                    mediaPause();
                } else {
                    useRadioStore.getState().actions.pause();
                }
            }),

            mpvPlayerListener.rendererStop(() => {
                if (!isRadioActive) {
                    mediaStop({ reset: false });
                } else {
                    useRadioStore.getState().actions.stop();
                }
            }),

            mpvPlayerListener.rendererSkipForward(() => {
                mediaSkipForward();
            }),

            mpvPlayerListener.rendererSkipBackward(() => {
                mediaSkipBackward();
            }),

            mpvPlayerListener.rendererToggleShuffle(() => {
                toggleShuffle();
            }),

            mpvPlayerListener.rendererToggleRepeat(() => {
                toggleRepeat();
            }),

            mpvPlayerListener.rendererVolumeMute(() => {
                mediaToggleMute();
            }),

            mpvPlayerListener.rendererVolumeUp(() => {
                increaseVolume(volumeWheelStep);
            }),

            mpvPlayerListener.rendererVolumeDown(() => {
                decreaseVolume(volumeWheelStep);
            }),

            mpvPlayerListener.rendererError((message: string) => {
                handleMpvError(message);
            }),
        ];

        return () => {
            unsubscribes.forEach((unsubscribe) => unsubscribe());
        };
    }, [
        decreaseVolume,
        handleMpvError,
        increaseVolume,
        isRadioActive,
        mediaAutoNext,
        mediaNext,
        mediaPause,
        mediaPlay,
        mediaPrevious,
        mediaSkipForward,
        mediaSkipBackward,
        mediaStop,
        mediaToggleMute,
        mediaTogglePlayPause,
        toggleRepeat,
        toggleShuffle,
        volumeWheelStep,
    ]);
};

const MainPlayerListenerHookInner = () => {
    useMainPlayerListener();
    return null;
};

export const MainPlayerListenerHook = () => {
    const isElectronEnv = isElectron();
    const mpvPlayerListener = isElectronEnv ? window.api.mpvPlayerListener : null;

    if (mpvPlayerListener === null) {
        return null;
    }

    return <MainPlayerListenerHookInner />;
};
