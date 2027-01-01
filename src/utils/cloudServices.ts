import { GOOGLE_CLIENT_ID, ONEDRIVE_CLIENT_ID } from '@constants/index';
import { CloudServiceId } from '@type/workspace.types';

// cspell:ignore onedrive

export type CloudService = {
  id: CloudServiceId;
  name: string;
  /** Where the user finds the files. */
  folder: string;
  /** Who can sign in. */
  accounts: string;
  clientId: string;
  /** Why the user has to connect again now and then. */
  reconnect: string;
  /** How to get a client id. */
  guide: string;
};

/** The storage of the user that pages can be kept in. */
export const CLOUD_SERVICES: CloudService[] = [
  {
    id: 'oneDrive',
    name: 'OneDrive',
    folder: 'Apps/Marky',
    accounts: 'With a personal Microsoft account, not one of a school or company.',
    clientId: ONEDRIVE_CLIENT_ID,
    reconnect: 'Microsoft asks you to connect again about once a day.',
    guide: 'docs/onedrive.md',
  },
  {
    id: 'googleDrive',
    name: 'Google Drive',
    folder: 'Marky',
    accounts: 'With your Google account.',
    clientId: GOOGLE_CLIENT_ID,
    reconnect: 'Google asks you to connect again after an hour.',
    guide: 'docs/google-drive.md',
  },
];

export const getService = (id: CloudServiceId) => CLOUD_SERVICES.find((service) => service.id === id)!;

const canSync = 'locks' in navigator && !!window.crypto?.subtle;
export const isUsable = ({ clientId }: CloudService) => canSync && !!clientId;
export const usableServices = CLOUD_SERVICES.filter(isUsable);
