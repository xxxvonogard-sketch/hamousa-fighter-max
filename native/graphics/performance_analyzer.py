# ============================================================
# 9. PYTHON PERFORMANCE ANALYZER
# ============================================================

import time
import json
import statistics
from collections import deque


class GamePerformanceAnalyzer:
    def __init__(self, sample_size=120):
        self.frame_times = deque(maxlen=sample_size)
        self.memory_samples = deque(maxlen=sample_size)

    def record_frame(self, frame_time_ms, memory_mb=0):
        self.frame_times.append(frame_time_ms)
        self.memory_samples.append(memory_mb)

    def get_report(self):
        if not self.frame_times:
            return {"status": "No samples"}
        average = statistics.mean(self.frame_times)
        return {
            "average_fps": round(1000 / average, 2),
            "average_frame_time_ms": round(average, 2),
            "minimum_fps": round(
                1000 / max(self.frame_times), 2
            ),
            "maximum_memory_mb": max(
                self.memory_samples
            ),
            "sample_count": len(self.frame_times)
        }

    def detect_performance_issues(self):
        if not self.frame_times:
            return []
        issues = []
        average = statistics.mean(self.frame_times)
        if average > 25:
            issues.append("High average frame time")
        if max(self.frame_times) > 50:
            issues.append("Severe frame spikes detected")
        if len(self.memory_samples) >= 10:
            first = statistics.mean(
                list(self.memory_samples)[:5]
            )
            last = statistics.mean(
                list(self.memory_samples)[-5:]
            )
            if last > first * 1.5 and last - first > 100:
                issues.append("Possible memory growth")
        return issues


def save_performance_report(analyzer, filename="performance.json"):
    report = {
        "performance": analyzer.get_report(),
        "issues": analyzer.detect_performance_issues()
    }
    with open(filename, "w", encoding="utf-8") as file:
        json.dump(report, file, indent=4)


# ============================================================
# 10. GRAPHICS CONFIGURATION STORAGE
# ============================================================

class GraphicsConfig:
    DEFAULTS = {
        "quality": "HIGH",
        "resolution_scale": 1.0,
        "shadows": True,
        "ambient_occlusion": True,
        "reflections": True,
        "bloom": True,
        "dynamic_resolution": True,
        "texture_quality": 3,
        "anti_aliasing": 4,
        "render_distance": 500,
        "fps_limit": 60
    }

    def __init__(self, filename="graphics_settings.json"):
        self.filename = filename
        self.settings = self.DEFAULTS.copy()

    def load(self):
        try:
            with open(self.filename, "r", encoding="utf-8") as file:
                saved = json.load(file)
            for key in self.DEFAULTS:
                if key in saved:
                    self.settings[key] = saved[key]
        except (OSError, ValueError):
            self.settings = self.DEFAULTS.copy()
        return self.settings

    def save(self):
        with open(self.filename, "w", encoding="utf-8") as file:
            json.dump(
                self.settings,
                file,
                indent=4
            )


# ============================================================
# 11. IMPORTANT INTEGRATION REQUIREMENTS
# ============================================================

"""
Integrate these modules into the EXISTING rendering engine.
Do not create a replacement game.
The graphics backend must connect to the actual renderer.
C++ modules require integration with the existing native engine
and build system. They are not automatically executable in a
browser or inside Python.
Python analyzer is for performance profiling and reporting.
It does not directly control GPU rendering.
Use actual supported renderer APIs for:
- FSR
- DLSS
- Reflex
- Temporal Upscaling
- Screen Space Reflections
- Ambient Occlusion
Never report unsupported features as enabled.
Preserve all existing game assets, scenes, controls and gameplay.
"""
