// Ambient declarations for the WPS JSA host objects used by jsa-host.js.
// They exist only in the WPS macro runtime; Node builds use injected fakes.

declare const Application:
  | {
      ActiveDocument?: {
        Path?: unknown;
        Name?: unknown;
      } | null;
    }
  | undefined;

declare function Shell(commandLine: string, windowStyle: number): number;

declare function alert(message: string): void;

declare const FileSystem:
  | {
      stat?: (path: string) => { isFile?: () => boolean; isDirectory?: () => boolean } | undefined;
      existsSync?: (path: string) => boolean;
    }
  | undefined;

// The ffi bridge is dynamically typed; jsa-host.js narrows it with typeof checks.
declare const ffi: any;
declare const FFI: any;
