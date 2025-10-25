import { useState, useEffect } from "react";
import { Button } from "./ui/button";
import { Slider } from "./ui/slider";
import { Card } from "./ui/card";
import { Badge } from "./ui/badge";
import {
  Play,
  Pause,
  RotateCcw,
  SkipForward,
  ChevronRight,
  HardDrive,
  Cpu,
  Database,
  ArrowDown,
  ArrowRight,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Progress } from "./ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs";

interface Page {
  id: number;
  values: number[];
}

interface Run {
  id: number;
  pages: Page[];
  color: string;
}

interface MergeStep {
  type: "initial" | "pass-0" | "merge-pass" | "complete";
  runs: Run[];
  activeRunIndices?: number[];
  outputRun?: Run;
  diskReads: number;
  diskWrites: number;
  passNumber?: number;
  description: string;
  mergeGroupIndex?: number;
  totalMergeGroups?: number;
}

const COLORS = [
  "bg-blue-500",
  "bg-green-500",
  "bg-purple-500",
  "bg-orange-500",
  "bg-pink-500",
  "bg-cyan-500",
  "bg-yellow-500",
  "bg-red-500",
  "bg-indigo-500",
  "bg-teal-500",
];

const COLOR_BORDERS = [
  "border-blue-500",
  "border-green-500",
  "border-purple-500",
  "border-orange-500",
  "border-pink-500",
  "border-cyan-500",
  "border-yellow-500",
  "border-red-500",
  "border-indigo-500",
  "border-teal-500",
];

export function ExternalMergeSortVisualization() {
  const [numPages, setNumPages] = useState(8);
  const [pageSize, setPageSize] = useState(1);
  const [bufferPages, setBufferPages] = useState(3);
  const [currentStep, setCurrentStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [steps, setSteps] = useState<MergeStep[]>([]);
  const [initialData, setInitialData] = useState<number[]>([]);
  const [viewMode, setViewMode] = useState<"overview" | "detailed">("overview");

  const generateDataValues = (count: number): number[] => {
    const values: number[] = [];
    for (let i = 0; i < count; i++) {
      values.push(Math.floor(Math.random() * 90) / 10 + 1);
    }
    return values;
  };

  const initializeSort = () => {
    const totalElements = numPages * pageSize;
    const data = generateDataValues(totalElements);
    setInitialData(data);

    const newSteps: MergeStep[] = [];
    let diskReads = 0;
    let diskWrites = 0;

    // Initial state
    newSteps.push({
      type: "initial",
      runs: [],
      diskReads: 0,
      diskWrites: 0,
      description: `Initial file with ${numPages} pages (${totalElements} elements total)`,
    });

    // Pass 0: Create sorted runs using B buffer pages
    const pass0Runs: Run[] = [];
    let pageId = 0;

    for (let i = 0; i < numPages; i += bufferPages) {
      const pagesInRun = Math.min(bufferPages, numPages - i);
      const startElement = i * pageSize;
      const endElement = (i + pagesInRun) * pageSize;
      const runSlice = data.slice(startElement, endElement);

      diskReads += pagesInRun;
      diskWrites += pagesInRun;

      const runPages: Page[] = [];
      for (let j = 0; j < runSlice.length; j += pageSize) {
        const pageValues = runSlice
          .slice(j, j + pageSize)
          .sort((a, b) => a - b); // Sort only this page
        runPages.push({
          id: pageId++,
          values: pageValues,
        });
      }

      pass0Runs.push({
        id: pass0Runs.length,
        pages: runPages,
        color: COLORS[pass0Runs.length % COLORS.length],
      });
    }

    newSteps.push({
      type: "pass-0",
      runs: pass0Runs,
      diskReads,
      diskWrites,
      passNumber: 0,
      description: `Pass 0: Used ${bufferPages} buffer pages to create ${
        pass0Runs.length
      } sorted run${
        pass0Runs.length > 1 ? "s" : ""
      } (Read ${diskReads} + Write ${diskWrites} = ${
        diskReads + diskWrites
      } pages)`,
    });

    // Merge passes
    let currentRuns = [...pass0Runs];
    let passNumber = 1;
    const mergeWays = bufferPages - 1;

    while (currentRuns.length > 1) {
      const newRuns: Run[] = [];
      let mergeGroupIndex = 0;
      const totalMergeGroups = Math.ceil(currentRuns.length / mergeWays);

      for (let i = 0; i < currentRuns.length; i += mergeWays) {
        const runsToMerge = currentRuns.slice(i, i + mergeWays);

        const allValues: number[] = [];
        let pagesRead = 0;
        runsToMerge.forEach((run) => {
          run.pages.forEach((page) => {
            allValues.push(...page.values);
            pagesRead++;
          });
        });
        diskReads += pagesRead;

        const mergedValues = allValues.sort((a, b) => a - b);

        const mergedPages: Page[] = [];
        for (let j = 0; j < mergedValues.length; j += pageSize) {
          mergedPages.push({
            id: pageId++,
            values: mergedValues.slice(j, j + pageSize),
          });
        }

        diskWrites += mergedPages.length;

        newRuns.push({
          id: newRuns.length,
          pages: mergedPages,
          color: COLORS[newRuns.length % COLORS.length],
        });

        newSteps.push({
          type: "merge-pass",
          runs: currentRuns,
          activeRunIndices: runsToMerge.map((r) => currentRuns.indexOf(r)),
          outputRun: newRuns[newRuns.length - 1],
          diskReads,
          diskWrites,
          passNumber,
          mergeGroupIndex,
          totalMergeGroups,
          description: `Pass ${passNumber}: Merging ${runsToMerge.length} run${
            runsToMerge.length > 1 ? "s" : ""
          } (group ${mergeGroupIndex + 1}/${totalMergeGroups})`,
        });

        mergeGroupIndex++;
      }

      currentRuns = newRuns;
      passNumber++;
    }

    const totalPasses = passNumber;
    const totalIO = diskReads + diskWrites;
    newSteps.push({
      type: "complete",
      runs: currentRuns,
      diskReads,
      diskWrites,
      description: `Complete! Total passes: ${totalPasses}, Total I/O cost: ${totalIO} page operations`,
    });

    setSteps(newSteps);
    setCurrentStep(0);
    setIsPlaying(false);
  };

  useEffect(() => {
    initializeSort();
  }, [numPages, pageSize, bufferPages]);

  useEffect(() => {
    if (isPlaying && currentStep < steps.length - 1) {
      const timer = setTimeout(() => {
        setCurrentStep((prev) => prev + 1);
      }, 2000);
      return () => clearTimeout(timer);
    } else if (currentStep >= steps.length - 1) {
      setIsPlaying(false);
    }
  }, [isPlaying, currentStep, steps.length]);

  const currentStepData = steps[currentStep];

  const numRuns = Math.ceil(numPages / bufferPages);
  const mergeWays = bufferPages - 1;
  const numMergePasses =
    numRuns > 1 ? Math.ceil(Math.log(numRuns) / Math.log(mergeWays)) : 0;
  const totalPasses = 1 + numMergePasses;
  const theoreticalCost = 2 * numPages * totalPasses;

  // Render a single page
  const renderPage = (
    page: Page,
    color: string,
    size: "sm" | "md" | "lg" = "md"
  ) => {
    const sizeClasses = {
      sm: "w-8 h-8 text-xs",
      md: "w-10 h-10 text-xs",
      lg: "w-12 h-12 text-sm",
    };

    return (
      <div className="flex gap-1">
        {page.values.map((val, idx) => (
          <div
            key={idx}
            className={`${sizeClasses[size]} ${color} text-white rounded flex items-center justify-center font-medium`}
          >
            {val.toFixed(1)}
          </div>
        ))}
      </div>
    );
  };

  // Render detailed merge view
  const renderDetailedMergeView = () => {
    if (!currentStepData || currentStepData.type !== "merge-pass") return null;

    const activeRuns =
      currentStepData.activeRunIndices?.map(
        (idx) => currentStepData.runs[idx]
      ) || [];

    return (
      <div className="space-y-6">
        {/* Title */}
        <div className="text-center">
          <h3 className="text-slate-900 mb-2">
            Pass {currentStepData.passNumber}: Merging {activeRuns.length} Runs
          </h3>
          <p className="text-slate-600">
            Using {mergeWays} input buffers + 1 output buffer
          </p>
        </div>

        {/* Disk (Input Runs) */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <Database className="h-5 w-5 text-slate-600" />
            <h4 className="text-slate-700">Input Runs from Disk</h4>
          </div>
          <div className="grid gap-3">
            {activeRuns.map((run, idx) => (
              <motion.div
                key={run.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: idx * 0.1 }}
                className={`border-2 ${
                  COLOR_BORDERS[run.id % COLOR_BORDERS.length]
                } rounded-lg p-3 bg-white`}
              >
                <div className="flex items-start gap-3">
                  <Badge className={`${run.color} text-white`}>
                    Run {run.id}
                  </Badge>
                  <div className="flex-1">
                    <div className="flex gap-2 flex-wrap">
                      {run.pages.map((page, pidx) => (
                        <div
                          key={page.id}
                          className="border border-slate-200 rounded p-1"
                        >
                          {renderPage(page, run.color, "sm")}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Arrow Down */}
        <div className="flex justify-center">
          <motion.div
            animate={{ y: [0, 10, 0] }}
            transition={{ repeat: Infinity, duration: 1.5 }}
          >
            <ArrowDown className="h-8 w-8 text-purple-500" />
          </motion.div>
        </div>

        {/* Main Memory Buffers */}
        <div className="border-4 border-purple-500 rounded-lg p-5 bg-gradient-to-br from-purple-50 to-blue-50">
          <div className="flex items-center gap-2 mb-4">
            <Cpu className="h-6 w-6 text-purple-700" />
            <h4 className="text-purple-900">Main Memory Buffers</h4>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            {/* Input Buffers */}
            <div>
              <div className="text-purple-700 mb-3 font-medium">
                Input Buffers ({mergeWays}):
              </div>
              <div className="space-y-3">
                {activeRuns.map((run, idx) => {
                  const firstPage = run.pages[0];
                  return (
                    <motion.div
                      key={run.id}
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: 0.3 + idx * 0.1 }}
                      className="bg-amber-100 border-2 border-amber-500 rounded-lg p-3"
                    >
                      <div className="text-amber-900 mb-2 font-medium">
                        INPUT {idx + 1} (Run {run.id})
                      </div>
                      {renderPage(firstPage, run.color, "md")}
                      <div className="mt-2 text-xs text-amber-700">
                        Reading from page 0 of run {run.id}
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </div>

            {/* Output Buffer */}
            <div>
              <div className="text-purple-700 mb-3 font-medium">
                Output Buffer (1):
              </div>
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.5 }}
                className="bg-green-100 border-2 border-green-500 rounded-lg p-3"
              >
                <div className="text-green-900 mb-2 font-medium">OUTPUT</div>
                {currentStepData.outputRun &&
                  currentStepData.outputRun.pages.length > 0 && (
                    <div className="space-y-2">
                      {currentStepData.outputRun.pages
                        .slice(0, 3)
                        .map((page, idx) => (
                          <div key={page.id}>
                            {renderPage(
                              page,
                              currentStepData.outputRun!.color,
                              "md"
                            )}
                          </div>
                        ))}
                      {currentStepData.outputRun.pages.length > 3 && (
                        <div className="text-xs text-green-700">
                          ... and {currentStepData.outputRun.pages.length - 3}{" "}
                          more page(s)
                        </div>
                      )}
                    </div>
                  )}
                <div className="mt-2 text-xs text-green-700">
                  Buffering merged values, writes to disk when full
                </div>
              </motion.div>
            </div>
          </div>

          {/* Merge process explanation */}
          <div className="mt-4 p-3 bg-white/50 rounded-lg border border-purple-300">
            <div className="text-sm text-purple-900">
              <strong>Merge Process:</strong> Compare the first (smallest) value
              from each input buffer, select the minimum, write it to the output
              buffer. When output buffer is full, write page to disk. When an
              input buffer is empty, load the next page from that run.
            </div>
          </div>
        </div>

        {/* Arrow Down */}
        <div className="flex justify-center">
          <motion.div
            animate={{ y: [0, 10, 0] }}
            transition={{ repeat: Infinity, duration: 1.5, delay: 0.5 }}
          >
            <ArrowDown className="h-8 w-8 text-green-500" />
          </motion.div>
        </div>

        {/* Output to Disk */}
        {currentStepData.outputRun && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.8 }}
            className="border-2 border-green-500 rounded-lg p-4 bg-green-50"
          >
            <div className="flex items-center gap-2 mb-3">
              <Database className="h-5 w-5 text-green-700" />
              <h4 className="text-green-900">Merged Run Written to Disk</h4>
            </div>
            <div className="flex items-start gap-3">
              <Badge
                className={`${currentStepData.outputRun.color} text-white`}
              >
                New Run {currentStepData.outputRun.id} (
                {currentStepData.outputRun.pages.length} pages)
              </Badge>
              <div className="flex gap-2 flex-wrap">
                {currentStepData.outputRun.pages.map((page) => (
                  <div
                    key={page.id}
                    className="border border-green-300 rounded p-1"
                  >
                    {renderPage(page, currentStepData.outputRun!.color, "sm")}
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </div>
    );
  };

  // Render overview
  const renderOverviewView = () => {
    if (!currentStepData) return null;

    return (
      <div className="space-y-6">
        {/* Initial unsorted data */}
        {currentStepData.type === "initial" && (
          <div>
            <div className="flex items-center gap-2 mb-4">
              <Database className="h-5 w-5 text-slate-600" />
              <h3 className="text-slate-700">
                Unsorted File on Disk ({numPages} pages)
              </h3>
            </div>
            <div className="flex flex-wrap gap-3">
              {Array.from({ length: numPages }).map((_, pageIdx) => {
                const pageValues = initialData.slice(
                  pageIdx * pageSize,
                  (pageIdx + 1) * pageSize
                );
                return (
                  <motion.div
                    key={pageIdx}
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: pageIdx * 0.05 }}
                    className="border-2 border-slate-300 rounded-lg p-2 bg-slate-100"
                  >
                    <div className="text-slate-500 text-xs mb-1 text-center">
                      P{pageIdx}
                    </div>
                    {renderPage(
                      { id: pageIdx, values: pageValues },
                      "bg-slate-400",
                      "lg"
                    )}
                  </motion.div>
                );
              })}
            </div>
          </div>
        )}

        {/* Pass 0: Sorted runs */}
        {currentStepData.type === "pass-0" && (
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Database className="h-5 w-5 text-slate-600" />
                <h3 className="text-slate-700">Pass 0: Sorted Runs on Disk</h3>
              </div>
              <Badge variant="outline">
                {currentStepData.runs.length} run
                {currentStepData.runs.length > 1 ? "s" : ""} created
              </Badge>
            </div>
            <div className="space-y-3">
              {currentStepData.runs.map((run, runIdx) => (
                <motion.div
                  key={run.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: runIdx * 0.1 }}
                  className={`border-2 ${
                    COLOR_BORDERS[run.id % COLOR_BORDERS.length]
                  } rounded-lg p-3 bg-white`}
                >
                  <div className="flex items-start gap-3">
                    <Badge className={`${run.color} text-white`}>
                      Run {run.id}
                    </Badge>
                    <div className="flex gap-2 flex-wrap">
                      {run.pages.map((page) => (
                        <div
                          key={page.id}
                          className="border border-slate-200 rounded p-1 bg-white"
                        >
                          {renderPage(page, run.color, "md")}
                        </div>
                      ))}
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        )}

        {/* Merge pass - overview */}
        {currentStepData.type === "merge-pass" && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h3 className="text-slate-700">
                  Pass {currentStepData.passNumber}
                </h3>
              </div>
              <Badge variant="outline">
                Merge group {(currentStepData.mergeGroupIndex || 0) + 1}/
                {currentStepData.totalMergeGroups}
              </Badge>
            </div>

            {/* All runs */}
            <div className="space-y-3">
              {currentStepData.runs.map((run, runIdx) => {
                const isActive =
                  currentStepData.activeRunIndices?.includes(runIdx);
                return (
                  <div
                    key={run.id}
                    className={`border-2 rounded-lg p-3 transition-all ${
                      isActive
                        ? `${
                            COLOR_BORDERS[run.id % COLOR_BORDERS.length]
                          } bg-amber-50 ring-2 ring-amber-300`
                        : "border-slate-200 bg-white opacity-30"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <Badge className={`${run.color} text-white`}>
                        Run {run.id}
                      </Badge>
                      <div className="flex gap-2 flex-wrap">
                        {run.pages.map((page) => (
                          <div
                            key={page.id}
                            className="border border-slate-200 rounded p-1"
                          >
                            {renderPage(page, run.color, "sm")}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Merged output */}
            {currentStepData.outputRun && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="border-2 border-green-500 rounded-lg p-4 bg-green-50"
              >
                <div className="flex items-center gap-2 mb-3">
                  <ArrowDown className="h-4 w-4 text-green-700" />
                  <h4 className="text-green-900">Merged Output</h4>
                </div>
                <div className="flex items-start gap-3">
                  <Badge
                    className={`${currentStepData.outputRun.color} text-white`}
                  >
                    New Run {currentStepData.outputRun.id}
                  </Badge>
                  <div className="flex gap-2 flex-wrap">
                    {currentStepData.outputRun.pages.map((page) => (
                      <div
                        key={page.id}
                        className="border border-green-300 rounded p-1"
                      >
                        {renderPage(
                          page,
                          currentStepData.outputRun!.color,
                          "md"
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}
          </div>
        )}

        {/* Complete */}
        {currentStepData.type === "complete" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-center py-8"
          >
            <div className="text-green-600 mb-4">
              <svg
                className="w-16 h-16 mx-auto"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            </div>
            <h3 className="text-slate-900 mb-4">Sorting Complete!</h3>
            {currentStepData.runs[0] && (
              <div className="max-w-4xl mx-auto">
                <Badge
                  className={`${currentStepData.runs[0].color} text-white mb-4`}
                >
                  Final Sorted File
                </Badge>
                <div className="flex gap-2 flex-wrap justify-center">
                  {currentStepData.runs[0].pages.map((page) =>
                    page.values.map((val, idx) => (
                      <div
                        key={idx}
                        className={`w-12 h-12 ${currentStepData.runs[0].color} text-white rounded flex items-center justify-center`}
                      >
                        {val.toFixed(1)}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </motion.div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="p-4">
          <label className="text-slate-700 mb-2 block">
            Number of Pages (N): {numPages}
          </label>
          <Slider
            value={[numPages]}
            onValueChange={(value) => setNumPages(value[0])}
            min={3}
            max={20}
            step={1}
            disabled={isPlaying}
          />
          <p className="text-slate-500 mt-1 text-xs">Total pages in the file</p>
        </Card>

        <Card className="p-4">
          <label className="text-slate-700 mb-2 block">
            Elements per Page: {pageSize}
          </label>
          <Slider
            value={[pageSize]}
            onValueChange={(value) => setPageSize(value[0])}
            min={1}
            max={3}
            step={1}
            disabled={isPlaying}
          />
          <p className="text-slate-500 mt-1 text-xs">
            Records per page (for display)
          </p>
        </Card>

        <Card className="p-4">
          <label className="text-slate-700 mb-2 block">
            Buffer Pages (B): {bufferPages}
          </label>
          <Slider
            value={[bufferPages]}
            onValueChange={(value) => setBufferPages(value[0])}
            min={3}
            max={Math.min(numPages, 8)}
            step={1}
            disabled={isPlaying}
          />
          <p className="text-slate-500 mt-1 text-xs">
            Memory buffers (B-1={mergeWays} way merge)
          </p>
        </Card>
      </div>

      {/* Cost Analysis */}
      <Card className="p-4 bg-gradient-to-r from-blue-50 to-purple-50 border-blue-200">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
          <div>
            <div className="text-slate-600">Runs Created (Pass 0)</div>
            <div className="text-slate-900">
              ⌈{numPages}/{bufferPages}⌉ = {numRuns}
            </div>
          </div>
          <div>
            <div className="text-slate-600">Merge Passes</div>
            <div className="text-slate-900">
              {numRuns > 1 ? (
                <>
                  ⌈log<sub>{mergeWays}</sub>({numRuns})⌉ = {numMergePasses}
                </>
              ) : (
                <>0 (already sorted)</>
              )}
            </div>
          </div>
          <div>
            <div className="text-slate-600">Total Passes</div>
            <div className="text-slate-900">
              1 + {numMergePasses} = {totalPasses}
            </div>
          </div>
          <div>
            <div className="text-slate-600">Total I/O Cost</div>
            <div className="text-slate-900">
              2N × {totalPasses} = {theoreticalCost} pages
            </div>
          </div>
        </div>
      </Card>

      {/* Playback Controls */}
      <div className="flex items-center justify-center gap-3">
        <Button
          variant="outline"
          size="icon"
          onClick={() => initializeSort()}
          disabled={isPlaying}
        >
          <RotateCcw className="h-4 w-4" />
        </Button>

        <Button
          variant="default"
          size="icon"
          onClick={() => setIsPlaying(!isPlaying)}
          disabled={currentStep >= steps.length - 1}
        >
          {isPlaying ? (
            <Pause className="h-4 w-4" />
          ) : (
            <Play className="h-4 w-4" />
          )}
        </Button>

        <Button
          variant="outline"
          size="icon"
          onClick={() =>
            setCurrentStep(Math.min(currentStep + 1, steps.length - 1))
          }
          disabled={currentStep >= steps.length - 1 || isPlaying}
        >
          <SkipForward className="h-4 w-4" />
        </Button>

        <div className="ml-4 text-slate-600">
          Step {currentStep + 1} of {steps.length}
        </div>
      </div>

      <Progress value={(currentStep / Math.max(steps.length - 1, 1)) * 100} />

      {/* Current Stats */}
      {currentStepData && (
        <div className="grid grid-cols-3 gap-4">
          <Card className="p-4 bg-blue-50 border-blue-200">
            <div className="flex items-center gap-2 mb-2">
              <HardDrive className="h-4 w-4 text-blue-600" />
              <div className="text-blue-600">Disk Reads</div>
            </div>
            <div className="text-blue-900">
              {currentStepData.diskReads} pages
            </div>
          </Card>
          <Card className="p-4 bg-green-50 border-green-200">
            <div className="flex items-center gap-2 mb-2">
              <HardDrive className="h-4 w-4 text-green-600" />
              <div className="text-green-600">Disk Writes</div>
            </div>
            <div className="text-green-900">
              {currentStepData.diskWrites} pages
            </div>
          </Card>
          <Card className="p-4 bg-purple-50 border-purple-200">
            <div className="flex items-center gap-2 mb-2">
              <Cpu className="h-4 w-4 text-purple-600" />
              <div className="text-purple-600">Total I/O</div>
            </div>
            <div className="text-purple-900">
              {currentStepData.diskReads + currentStepData.diskWrites} pages
            </div>
          </Card>
        </div>
      )}

      {/* Step Description */}
      {currentStepData && (
        <Card className="p-4 bg-slate-50">
          <div className="flex items-center gap-2">
            <ChevronRight className="h-5 w-5 text-slate-500" />
            <span className="text-slate-700">
              {currentStepData.description}
            </span>
          </div>
          {currentStepData.type === "complete" && (
            <div className="mt-3 pt-3 border-t border-slate-300">
              <div className="text-slate-600 text-sm">
                <strong>Formula verification:</strong> Theoretical I/O = 2N ×
                (⌈log<sub>{mergeWays}</sub>({numRuns})⌉ + 1) = 2×{numPages} ×{" "}
                {totalPasses} = {theoreticalCost} pages
                {currentStepData.diskReads + currentStepData.diskWrites ===
                  theoreticalCost && (
                  <span className="text-green-600 ml-2">
                    ✓ Matches actual I/O!
                  </span>
                )}
              </div>
            </div>
          )}
        </Card>
      )}

      {/* Visualization Area with Tabs */}
      {currentStepData && (
        <Card className="p-6">
          <Tabs
            value={viewMode}
            onValueChange={(v) => setViewMode(v as "overview" | "detailed")}
          >
            <TabsList className="grid w-full grid-cols-2 mb-6">
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger
                value="detailed"
                disabled={currentStepData.type !== "merge-pass"}
              >
                Detailed Merge View
              </TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="min-h-[400px]">
              {renderOverviewView()}
            </TabsContent>

            <TabsContent value="detailed" className="min-h-[400px]">
              {renderDetailedMergeView()}
            </TabsContent>
          </Tabs>
        </Card>
      )}
    </div>
  );
}
