// Typed bridge to the Tauri commands (see src-tauri/src/commands.rs).
// Naming: command args are camelCase on this side (Tauri maps to the Rust
// snake_case params); payload fields are camelCase via serde.

import { invoke, Channel } from "@tauri-apps/api/core";

export interface Identity {
  name: string;
  fingerprint: string;
  dataDir: string;
  stagingDir: string;
  defaultTarget: string;
  /** Identity TLS certificate (base64 DER) for `todoke send --addr`. */
  certB64: string;
}

export interface Device {
  name: string;
  fingerprint: string;
  certB64: string;
  addr: string;
  port: number;
  /** true when the peer was added by address rather than discovered */
  manual?: boolean;
}

export interface ReceiptFile {
  path: string;
  size: number;
  hash: string;
  chunks: number;
}

export interface Receipt {
  manifestHash: string;
  files: ReceiptFile[];
}

export type SendEvent =
  | { event: "fileStarted"; data: { path: string; size: number } }
  | { event: "chunkSent"; data: { path: string; chunk: number; bytes: number } }
  | { event: "fileSent"; data: { path: string } }
  | { event: "finished"; data: { receipt: Receipt } }
  | { event: "failed"; data: { message: string } };

export interface IncomingReceipt {
  fromAddr: string;
  manifestHash: string;
  files: ReceiptFile[];
  totalBytes: number;
  ok: boolean;
  error: string | null;
  atUnixMs: number;
}

export interface ReceiveStatus {
  on: boolean;
  port: number | null;
  target: string | null;
  addr: string | null;
}

export interface PathsStats {
  files: number;
  totalBytes: number;
  skipped: number;
}

export interface Prefs {
  listenOnLaunch: boolean;
  closeToTray: boolean;
  notifyOnArrival: boolean;
  startAtLogin: boolean;
}

export type PrefsPatch = Partial<Prefs>;

export function getIdentity(): Promise<Identity> {
  return invoke("get_identity");
}

export function setDeviceName(name: string): Promise<Identity> {
  return invoke("set_device_name", { name });
}

export function listDevices(timeoutMs = 3000): Promise<Device[]> {
  return invoke("list_devices", { timeoutMs });
}

/**
 * Starts a send session; resolves with the session id immediately. Progress
 * and the outcome (`finished`/`failed`) arrive on `onMessage`, strictly in
 * engine order — the IPC Channel is constructed here so callers never touch
 * Tauri internals.
 */
export function sendFiles(
  paths: string[],
  device: Device,
  onMessage: (event: SendEvent) => void,
): Promise<number> {
  const channel = new Channel<SendEvent>();
  channel.onmessage = onMessage;
  return invoke("send_files", {
    paths,
    addr: `${device.addr}:${device.port}`,
    fingerprint: device.fingerprint,
    certB64: device.certB64,
    onEvent: channel,
  });
}

export function cancelTransfer(session: number): Promise<void> {
  return invoke("cancel_transfer", { session });
}

export function receiveStart(target?: string): Promise<ReceiveStatus> {
  return invoke("receive_start", { target: target ?? null });
}

export function receiveStop(): Promise<ReceiveStatus> {
  return invoke("receive_stop");
}

export function receiveStatus(): Promise<ReceiveStatus> {
  return invoke("receive_status");
}

export function getReceiveTarget(): Promise<string> {
  return invoke("get_receive_target");
}

export function setReceiveTarget(target: string): Promise<ReceiveStatus> {
  return invoke("set_receive_target", { target });
}

export function statPaths(paths: string[]): Promise<PathsStats> {
  return invoke("stat_paths", { paths });
}

export function getPrefs(): Promise<Prefs> {
  return invoke("get_prefs");
}

export function setPrefs(patch: PrefsPatch): Promise<Prefs> {
  return invoke("set_prefs", { patch });
}
