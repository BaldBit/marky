/** Parts of the File System Access API that TypeScript does not know. Only some browsers have them. */
interface FileSystemDirectoryHandle {
  keys(): AsyncIterableIterator<string>;
  queryPermission(options: { mode: 'readwrite' }): Promise<PermissionState>;
  requestPermission(options: { mode: 'readwrite' }): Promise<PermissionState>;
}

interface Window {
  showDirectoryPicker(options: { id: string; mode: 'readwrite'; startIn: string }): Promise<FileSystemDirectoryHandle>;
}
