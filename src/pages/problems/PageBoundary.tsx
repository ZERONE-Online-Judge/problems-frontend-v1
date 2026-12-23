import { Component, type PropsWithChildren } from 'react';

// A tab may still reference a previous release's route files. Keep navigation
// available and let the reader decide when to reload.
export default class PageBoundary extends Component<PropsWithChildren> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="practice-state">
        화면을 불러오지 못했습니다.{' '}
        <button
          type="button"
          className="practice-button"
          onClick={() => window.location.reload()}
        >
          새로고침
        </button>
      </div>
    );
  }
}
