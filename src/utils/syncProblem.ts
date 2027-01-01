/** Something that the user has to decide or know before syncing can go on. Its name says what. */
export class SyncProblem extends Error {
  constructor(
    name:
      | 'Empty' // Everything in the cloud is gone.
      | 'Choose' // There are pages here and in the cloud.
      | 'Offline'
      | 'SignIn'
      | 'Full'
      | 'Busy'
      | 'NoAccess'
      | 'Outdated' // A newer version of the app wrote there.
  ) {
    super(name);
    this.name = name;
  }
}
