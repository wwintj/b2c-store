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
    return "暂不可用";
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
      label: "磁盘使用率",
      value: Number.isFinite(usedPercent) ? `${usedPercent}%` : "暂不可用",
      percent: clampPercent(usedPercent),
      note: "通过只读 df -k / 获取"
    };
  } catch {
    return {
      label: "磁盘使用率",
      value: "暂不可用",
      percent: null,
      note: "当前环境无法读取磁盘信息"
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
        note: "读取 /proc/net/dev 累计接收字节"
      },
      {
        label: "出站流量",
        value: formatBytes(totals.tx),
        percent: clampPercent((totals.tx / maxTraffic) * 100),
        note: "读取 /proc/net/dev 累计发送字节"
      }
    ];
  } catch {
    return [
      { label: "入站流量", value: "暂不可用", percent: null, note: "当前环境无法读取 /proc/net/dev" },
      { label: "出站流量", value: "暂不可用", percent: null, note: "当前环境无法读取 /proc/net/dev" }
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
    { label: "CPU 使用率", value: `${cpuPercent}%`, percent: cpuPercent, note: "按 1 分钟负载估算" },
    { label: "内存使用率", value: `${memoryUsedPercent}%`, percent: memoryUsedPercent, note: `${formatBytes(totalMemory - freeMemory)} 已用` },
    diskMetric,
    ...networkMetrics
  ];

  return (
    <AdminShell title="仪表盘" description="后台运行状态概览。流量为系统累计值，非实时速率。">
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
