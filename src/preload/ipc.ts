import { ipcRenderer, type IpcRendererEvent } from 'electron';

export const onIpc = (
    channel: string,
    listener: (event: IpcRendererEvent, ...args: any[]) => void,
): (() => void) => {
    ipcRenderer.on(channel, listener);
    return () => {
        ipcRenderer.removeListener(channel, listener);
    };
};

const removeAllListeners = (channel: string) => {
    ipcRenderer.removeAllListeners(channel);
};

const send = (channel: string, ...args: any[]) => {
    ipcRenderer.send(channel, ...args);
};

export const ipc = {
    removeAllListeners,
    send,
};

export type Ipc = typeof ipc;
