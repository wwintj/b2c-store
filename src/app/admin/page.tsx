import { execFile } from "child_process";
import { readFile } from "fs/promises";
import os from "os";
import { promisify } from "util";
import { AdminShell } from "@/components/admin-shell";

const execFileAsync = promisify(execFile);

type Metric = {
  label: string;
  value: string;
  percent: number | null;
  note: string;
};

function clampPercent(value: number) {
  if (!Number.isFinite(value)) {
    return null;
  }

  return Math.min(100, Math.max(0, Math.round(value)));
}

function formatBytes(value: number) {
  if (!Number.isFinite(value)) {
    return "暫不可用";
  }

  const units = ["B", "KB", "MB", "GB", "TB"];
  let amount = value;
  let index = 0;
  while (amount >= 1024 && index < units.length - 1) {
    amount /= 1024;
    index += 1;
  }

  return `${amount.toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
}

async function getDiskMetric(): Promise<Metric> {
  try {
    const { stdout } = await execFileAsync("df", ["-k", "/"]);
    const [, row] = stdout.trim().split(/\r?\n/);
    const parts = row.trim().split(/\s+/);
    const usedPercent = Number(parts[4]?.replace("%", ""));

    return {
      label: "磁碟使用率",
      value: Number.isFinite(usedPercent) ? `${usedPercent}%` : "暫不可用",
      percent: clampPercent(usedPercent),
      note: "透過只讀 df -k / 取得"
    };
  } catch {
    return {
      label: "磁碟使用率",
      value: "暫不可用",
      percent: null,
      note: "目前環境無法讀取磁碟資訊"
    };
  }
}

async function getNetworkMetrics(): Promise<Metric[]> {
  try {
    const content = await readFile("/proc/net/dev", "utf8");
    const totals = content
      .split(/\r?\n/)
      .slice(2)
      .map((line) => line.trim())
      .filter(Boolean)
      .reduce(
        (acc, line) => {
          const [iface, values] = line.split(":");
          if (!iface || iface.trim() === "lo" || !values) {
            return acc;
          }
          const fields = values.trim().split(/\s+/).map(Number);
          return {
            rx: acc.rx + (fields[0] || 0),
            tx: acc.tx + (fields[8] || 0)
          };
        },
        { rx: 0, tx: 0 }
      );
    const maxTraffic = Math.max(totals.rx, totals.tx, 1);

    return [
      {
        label: "入站流量",
        value: formatBytes(totals.rx),
        percent: clampPercent((totals.rx / maxTraffic) * 100),
        note: "讀取 /proc/net/dev 累計接收位元組"
      },
      {
        label: "出站流量",
        value: formatBytes(totals.tx),
        percent: clampPercent((totals.tx / maxTraffic) * 100),
        note: "讀取 /proc/net/dev 累計傳送位元組"
      }
    ];
  } catch {
    return [
      { label: "入站流量", value: "暫不可用", percent: null, note: "目前環境無法讀取 /proc/net/dev" },
      { label: "出站流量", value: "暫不可用", percent: null, note: "目前環境無法讀取 /proc/net/dev" }
    ];
  }
}

export default async function AdminHomePage() {
  const totalMemory = os.totalmem();
  const freeMemory = os.freemem();
  const memoryUsedPercent = clampPercent(((totalMemory - freeMemory) / totalMemory) * 100) ?? 0;
  const loadAverage = os.loadavg()[0] ?? 0;
  const cpuCount = os.cpus().length;
  const cpuPercent = clampPercent((loadAverage / Math.max(cpuCount, 1)) * 100) ?? 0;
  const [diskMetric, networkMetrics] = await Promise.all([
    getDiskMetric(),
    getNetworkMetrics()
  ]);
  const cards: Metric[] = [
    { label: "CPU 使用率", value: `${cpuPercent}%`, percent: cpuPercent, note: "依 1 分鐘負載估算" },
    { label: "記憶體使用率", value: `${memoryUsedPercent}%`, percent: memoryUsedPercent, note: `${formatBytes(totalMemory - freeMemory)} 已使用` },
    diskMetric,
    ...networkMetrics
  ];

  return (
    <AdminShell title="儀表盤" description="後台運行狀態概覽。流量為系統累計值，非即時速率。">
      <div className="grid gap-4 md:grid-cols-3">
        {cards.map((item) => (
          <div key={item.label} className="rounded-md border bg-card p-4">
            <p className="text-sm text-muted-foreground">{item.label}</p>
            <p className="mt-3 text-2xl font-semibold">{item.value}</p>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary"
                style={{ width: `${item.percent ?? 0}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-muted-foreground">{item.note}</p>
          </div>
        ))}
      </div>
    </AdminShell>
  );
}
