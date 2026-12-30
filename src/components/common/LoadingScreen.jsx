
import "./LoadingScreen.css";

function LoadingScreen() {
  return (
    <div className="loading-screen">
      <div className="loading-content">
        <img
          src={`${import.meta.env.BASE_URL}brand/logo.png`}
          alt="Effect Wing"
          className="loading-logo"
          width="160"
          height="160"
          decoding="async"
          draggable="false"
        />

        <div
          className="loading-indicator"
          role="status"
          aria-label="Loading Effect Wing"
        >
          <span></span>
          <span></span>
          <span></span>
        </div>
      </div>
    </div>
  );
}

export default LoadingScreen;
