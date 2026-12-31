import { Component, ReactNode, RefObject } from 'react';

import { getPlaces, glide, Places } from '@utils/motion';

type Props = {
  /** What the list is in. */
  root: RefObject<HTMLElement>;
  children: ReactNode;
};

/**
 * Lets the parts of a list that have `data-glide` move to their new places when the list changes. A class, because only
 * those can look at the page right before it changes.
 */
export default class Glide extends Component<Props> {
  getParts() {
    return this.props.root.current?.querySelectorAll('[data-glide]') ?? [];
  }

  getSnapshotBeforeUpdate() {
    return getPlaces(this.getParts());
  }

  componentDidUpdate(_props: Props, _state: unknown, before: Places) {
    glide(before, this.getParts());
  }

  render() {
    return this.props.children;
  }
}
