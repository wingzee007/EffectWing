
import "./LoadingScreen.css";

function LoadingScreen() {
  return (
    <div className="loading-screen">

      <div className="loading-content">

        <img
          src="/brand/effect-wing-logo.png"
          alt="Effect Wing"
          className="loading-logo"
        />

        <div className="loading-indicator">
          <span></span>
          <span></span>
          <span></span>
        </div>

      </div>

    </div>
  );
}

export default LoadingScreen;
