#include <vector>
#include <unordered_map>
#include <cmath>
#include <cstdint>

struct Vec2 {
    float x;
    float y;
};

struct Cell {
    int x;
    int y;

    bool operator==(const Cell& other) const {
        return x == other.x && y == other.y;
    }
};

struct CellHash {
    std::size_t operator()(const Cell& cell) const {
        const std::size_t h1 = std::hash<int>{}(cell.x);
        const std::size_t h2 = std::hash<int>{}(cell.y);
        return h1 ^ (h2 + 0x9e3779b9 + (h1 << 6) + (h1 >> 2));
    }
};

class SoldierSpatialGrid {
public:
    explicit SoldierSpatialGrid(float size = 128.0f)
        : cellSize(size > 0.0f ? size : 128.0f) {}

    void rebuild(const std::vector<Vec2>& positions) {
        grid.clear();
        soldierPositions = positions;

        for (int i = 0; i < static_cast<int>(positions.size()); ++i) {
            const Cell cell = getCell(positions[i]);
            grid[cell].push_back(i);
        }
    }

    std::vector<int> findNearby(
        const Vec2& position,
        float radius
    ) const {
        std::vector<int> result;

        if (radius < 0.0f) {
            return result;
        }

        const int minX = static_cast<int>(
            std::floor((position.x - radius) / cellSize)
        );
        const int maxX = static_cast<int>(
            std::floor((position.x + radius) / cellSize)
        );
        const int minY = static_cast<int>(
            std::floor((position.y - radius) / cellSize)
        );
        const int maxY = static_cast<int>(
            std::floor((position.y + radius) / cellSize)
        );

        const float radiusSquared = radius * radius;

        for (int x = minX; x <= maxX; ++x) {
            for (int y = minY; y <= maxY; ++y) {
                const auto it = grid.find({x, y});

                if (it == grid.end()) {
                    continue;
                }

                for (const int index : it->second) {
                    const Vec2& other = soldierPositions[index];

                    const float dx = other.x - position.x;
                    const float dy = other.y - position.y;

                    if (dx * dx + dy * dy <= radiusSquared) {
                        result.push_back(index);
                    }
                }
            }
        }

        return result;
    }

private:
    float cellSize;

    std::vector<Vec2> soldierPositions;

    std::unordered_map<
        Cell,
        std::vector<int>,
        CellHash
    > grid;

    Cell getCell(const Vec2& position) const {
        return {
            static_cast<int>(std::floor(position.x / cellSize)),
            static_cast<int>(std::floor(position.y / cellSize))
        };
    }
};
