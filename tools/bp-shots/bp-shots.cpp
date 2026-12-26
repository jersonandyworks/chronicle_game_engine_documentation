// Renders Blueprint pictures for the docs, using the editor's own image export,
// and compile-checks every example graph with the editor's compiler.
//
//   bp-shots --dump nodes.json                 write the node library as JSON
//   bp-shots <projectDir> <outDir> <font.ttf>  render <projectDir>/blueprints/*.bp
//
// Files named node-*.bp are single-node pictures and are not compile-checked.
#include "ui/BlueprintEditorDialog.hpp"
#include "blueprint/BlueprintFile.hpp"
#include "blueprint/Compiler.hpp"
#include "blueprint/GraphLayout.hpp"
#include "blueprint/NodeLibrary.hpp"

#include <algorithm>
#include <cstdio>
#include <filesystem>
#include <map>
#include <string>
#include <vector>

namespace fs = std::filesystem;
namespace L = bp::layout;

static std::string esc(const std::string& s) {
    std::string o;
    for(char c : s) { if(c == '"' || c == '\\') o += '\\'; o += c; }
    return o;
}

static int dump(const char* path) {
    FILE* f = std::fopen(path, "w");
    if(!f) return 1;
    std::fprintf(f, "[\n");
    bool first = true;
    for(const bp::NodeDef& d : bp::nodeLibrary()) {
        std::fprintf(f, "%s{\"kind\":\"%s\",\"title\":\"%s\",\"category\":\"%s\",\"pins\":[", first ? "" : ",\n",
                     d.kind.c_str(), d.title.c_str(), d.category.c_str());
        first = false;
        bool fp = true;
        for(const bp::PinDef& p : d.pins) {
            std::fprintf(f, "%s{\"name\":\"%s\",\"dir\":\"%s\",\"type\":\"%s\",\"def\":\"%s\"}", fp ? "" : ",",
                         p.name.c_str(), p.dir == bp::Dir::In ? "in" : "out", bp::typeName(p.type),
                         p.dir == bp::Dir::In ? esc(p.text).c_str() : "");
            fp = false;
        }
        std::fprintf(f, "]}");
    }
    std::fprintf(f, "\n]\n");
    std::fclose(f);
    return 0;
}

constexpr float kGapX = 60.0f;

// Left to right by wire depth. Value nodes sit just before what reads them, under
// the execution row; unrelated chains are stacked one above the other.
static void layout(bp::Graph& g) {
    std::map<int, bp::Node*> byId;
    for(bp::Node& n : g.nodes) byId[n.id] = &n;
    std::map<int, int> parent;
    for(auto& [id, n] : byId) parent[id] = id;
    auto find = [&](int a) { while(parent[a] != a) a = parent[a] = parent[parent[a]]; return a; };
    for(const bp::Link& l : g.links) parent[find(l.fromNode)] = find(l.toNode);

    std::map<int, int> col;
    // Both sides of a Branch, Sequence or Flip Flop start in the same column, so
    // the upper wire never runs behind the lower node.
    for(std::size_t pass = 0; pass < g.nodes.size() * 2; ++pass) {
        for(const bp::Link& l : g.links) col[l.toNode] = std::max(col[l.toNode], col[l.fromNode] + 1);
        for(const bp::Link& a : g.links)
            for(const bp::Link& b : g.links)
                if(a.fromNode == b.fromNode && a.fromPin != b.fromPin && a.toPin == "exec" && b.toPin == "exec")
                    col[a.toNode] = std::max(col[a.toNode], col[b.toNode]);
    }

    auto isValue = [&](int id) {
        const bp::NodeDef* d = bp::findNode(byId[id]->kind);
        for(const bp::PinDef& p : d->pins) if(p.type == bp::Type::Exec) return false;
        return true;
    };
    for(std::size_t pass = 0; pass < g.nodes.size(); ++pass)
        for(auto& [id, n] : byId) {
            if(!isValue(id)) continue;
            int next = -1;
            for(const bp::Link& l : g.links)
                if(l.fromNode == id && (next < 0 || col[l.toNode] < next)) next = col[l.toNode];
            if(next > 0) col[id] = next - 1;
        }

    std::map<int, std::vector<int>> comps;
    for(auto& [id, n] : byId) comps[find(id)].push_back(id);
    std::vector<std::vector<int>> order;
    for(auto& [root, ids] : comps) order.push_back(ids);
    std::sort(order.begin(), order.end(), [](const auto& a, const auto& b) { return a.front() < b.front(); });

    float baseY = 0.0f;
    for(const auto& ids : order) {
        std::map<int, std::vector<int>> columns;
        int last = 0;
        for(int id : ids) { columns[col[id]].push_back(id); last = std::max(last, col[id]); }
        auto width = [&](const std::vector<int>& list) {
            float w = 0.0f;
            for(int id : list) w = std::max(w, L::nodeBox(*byId[id], bp::findNode(byId[id]->kind)).w);
            return w;
        };
        std::vector<std::vector<int>> band;
        for(int c = 0; c <= last; ++c) band.push_back(columns[c]);
        std::vector<float> x;
        float at = 0.0f;
        for(const auto& list : band) { x.push_back(at); at += width(list) + kGapX; }
        // Right to left, so a value node can be ordered by where its reader ended up.
        float bottom = 0.0f;
        std::map<int, float> placedY;
        for(int c = static_cast<int>(band.size()) - 1; c >= 0; --c) {
            auto key = [&](int id) {
                if(!isValue(id)) return static_cast<float>(id);
                float y = 1.0e4f;
                for(const bp::Link& l : g.links)
                    if(l.fromNode == id && placedY.count(l.toNode)) y = std::min(y, placedY[l.toNode]);
                return 100000.0f + y * 10.0f + static_cast<float>(id);
            };
            std::vector<int> list = band[static_cast<std::size_t>(c)];
            std::sort(list.begin(), list.end(), [&](int a, int b) { return key(a) < key(b); });
            float y = 0.0f;
            for(int id : list) {
                bp::Node& n = *byId[id];
                // Keep the band the execution wires run along free of value nodes.
                if(isValue(id) && c > 0) y = std::max(y, 104.0f);
                n.x = x[static_cast<std::size_t>(c)];
                n.y = baseY + y;
                placedY[id] = y;
                y += L::nodeBox(n, bp::findNode(n.kind)).h + 26.0f;
            }
            bottom = std::max(bottom, y);
        }
        baseY += bottom + 70.0f;
    }
}

int main(int argc, char** argv) {
    if(argc == 3 && std::string(argv[1]) == "--dump") return dump(argv[2]);
    if(argc != 4) { std::fprintf(stderr, "usage: bp-shots <projectDir> <outDir> <font.ttf>\n"); return 2; }
    const fs::path root = argv[1], out = argv[2];
    std::vector<std::string> names;
    for(const auto& e : fs::directory_iterator(root / "blueprints"))
        if(e.path().extension() == ".bp") names.push_back(e.path().stem().string());
    std::sort(names.begin(), names.end());

    SetTraceLogLevel(LOG_WARNING);
    SetConfigFlags(FLAG_WINDOW_HIDDEN | FLAG_MSAA_4X_HINT);
    InitWindow(1280, 720, "bp-shots");
    int bad = 0;
    {
        Theme theme = Theme::createDefault(argv[3]);
        EditorLayout editorLayout;
        editorLayout.recompute(1280, 720, 0.2f, 0.8f);
        for(const std::string& name : names) {
            const std::string file = (root / "blueprints" / (name + ".bp")).string();
            bp::Blueprint b;
            std::string err, info;
            if(!bp::load(file, b, err)) { std::printf("%s: %s\n", name.c_str(), err.c_str()); ++bad; continue; }
            for(bp::Graph& g : b.graphs) {
                layout(g);
                // A comment written with y = -12345 goes around the chain its x names (0: every node).
                for(bp::Comment& c : g.comments) {
                    if(c.y != -12345.0f) continue;
                    std::vector<int> ids;
                    const int anchor = static_cast<int>(c.x);
                    std::map<int, int> parent;
                    for(const bp::Node& n : g.nodes) parent[n.id] = n.id;
                    auto find = [&](int a) { while(parent[a] != a) a = parent[a] = parent[parent[a]]; return a; };
                    for(const bp::Link& l : g.links) parent[find(l.fromNode)] = find(l.toNode);
                    for(const bp::Node& n : g.nodes)
                        if(anchor == 0 || find(n.id) == find(anchor)) ids.push_back(n.id);
                    L::Box box{};
                    if(L::commentAround(g, ids, box)) { c.x = box.x; c.y = box.y; c.w = box.w; c.h = box.h; }
                    else { c.x = 0.0f; c.y = 0.0f; }
                }
            }
            if(name.rfind("node-", 0) != 0) {
                const bp::CompileResult r = bp::compile(b, "Doc");
                for(const auto& d : r.diagnostics) std::printf("%s: %s\n", name.c_str(), bp::format(d, name).c_str());
                if(!r.ok || !r.diagnostics.empty()) ++bad;
                if(r.ok) {
                    if(FILE* f = std::fopen((root / (name + ".cpp")).string().c_str(), "w")) {
                        std::fputs(r.code.c_str(), f);
                        std::fclose(f);
                    }
                }
            }
            if(!bp::save(file, b, err)) { std::printf("%s: %s\n", name.c_str(), err.c_str()); ++bad; continue; }
            ui::BlueprintEditorDialog dlg;
            if(!dlg.open(root.string(), name, err) ||
               !dlg.exportImage((out / (name + ".png")).string(), theme, info, err)) {
                std::printf("%s: %s\n", name.c_str(), err.c_str());
                ++bad;
            }
            // Each function page gets a picture of its own.
            for(int i = 1; i < static_cast<int>(b.graphs.size()) && dlg.isOpen(); ++i) {
                dlg.setActiveGraph(i);
                if(!dlg.exportImage((out / (name + ".page" + std::to_string(i) + ".png")).string(), theme, info, err)) {
                    std::printf("%s page %d: %s\n", name.c_str(), i, err.c_str());
                    ++bad;
                }
            }
            dlg.unload();
        }
        theme.unload();
    }
    CloseWindow();
    std::printf("%zu pictures, %d problem(s)\n", names.size(), bad);
    return bad == 0 ? 0 : 1;
}
