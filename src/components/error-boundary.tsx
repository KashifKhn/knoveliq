import { Component, type PropsWithChildren } from 'react';
import { Button, Copy, Gem, Heading, Page } from './atelier';

type State = { failed: boolean };

export class AppErrorBoundary extends Component<PropsWithChildren, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return <Page>
      <Gem />
      <Heading title="Something went wrong" />
      <Copy muted>Your library and chats are safe on this device. Reopen the screen to continue.</Copy>
      <Button label="Try again" onPress={() => this.setState({ failed: false })} />
    </Page>;
  }
}
