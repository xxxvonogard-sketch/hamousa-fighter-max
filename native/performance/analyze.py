import csv
import statistics
import sys

def analyze_frame_times(file_path):
    frame_times = []

    with open(file_path, "r", newline="") as file:
        reader = csv.DictReader(file)

        if not reader.fieldnames or "frame_ms" not in reader.fieldnames:
            raise ValueError("CSV must contain a frame_ms column")

        for row in reader:
            value = float(row["frame_ms"])

            if value > 0:
                frame_times.append(value)

    if not frame_times:
        raise ValueError("No valid frame measurements found")

    sorted_times = sorted(frame_times)

    def percentile(values, percentage):
        index = int((len(values) - 1) * percentage)
        return values[index]

    average_ms = statistics.mean(frame_times)
    p95_ms = percentile(sorted_times, 0.95)
    p99_ms = percentile(sorted_times, 0.99)

    print("=== GAME PERFORMANCE REPORT ===")
    print(f"Frames analyzed: {len(frame_times)}")
    print(f"Average frame time: {average_ms:.2f} ms")
    print(f"95th percentile: {p95_ms:.2f} ms")
    print(f"99th percentile: {p99_ms:.2f} ms")
    print(f"Average FPS equivalent: {1000 / average_ms:.1f}")
    print(f"95th percentile FPS: {1000 / p95_ms:.1f}")
    print(f"99th percentile FPS: {1000 / p99_ms:.1f}")

if __name__ == "__main__":
    if len(sys.argv) != 2:
        print("Usage: python analyze.py frame_times.csv")
        raise SystemExit(1)

    analyze_frame_times(sys.argv[1])
