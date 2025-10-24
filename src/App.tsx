import { useState, useEffect } from 'react';
import { ExternalMergeSortVisualization } from './components/ExternalMergeSortVisualization';
import { Card } from './components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './components/ui/tabs';

export default function App() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-8">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-8">
          <h1 className="text-slate-900 mb-2">External Merge Sort Visualization</h1>
          <p className="text-slate-600">
            Watch how external merge sort minimizes disk access costs using k-way merging
          </p>
        </div>

        <Card className="p-6 bg-white shadow-lg">
          <Tabs defaultValue="visualization" className="w-full">
            <TabsList className="grid w-full grid-cols-2 mb-6">
              <TabsTrigger value="visualization">Visualization</TabsTrigger>
              <TabsTrigger value="explanation">How It Works</TabsTrigger>
            </TabsList>
            
            <TabsContent value="visualization">
              <ExternalMergeSortVisualization />
            </TabsContent>
            
            <TabsContent value="explanation" className="space-y-4">
              <div>
                <h3 className="text-slate-900 mb-2">What is External Merge Sort?</h3>
                <p className="text-slate-600">
                  External merge sort is designed for sorting large datasets (N pages) that don't fit in main memory. 
                  It uses B buffer pages in memory and minimizes expensive disk I/O operations through efficient multi-way merging.
                </p>
              </div>

              <div>
                <h3 className="text-slate-900 mb-2">The Two-Phase Process</h3>
                <div className="space-y-3">
                  <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
                    <h4 className="text-blue-900 mb-1">Pass 0: Create Sorted Runs</h4>
                    <p className="text-blue-700 mb-2">
                      Use all B buffer pages to read, sort, and write back runs of B pages each.
                    </p>
                    <ul className="text-blue-700 space-y-1 text-sm">
                      <li>• Produces ⌈N/B⌉ sorted runs</li>
                      <li>• Each run contains B pages (except possibly the last)</li>
                      <li>• I/O cost: Read N pages + Write N pages = 2N</li>
                    </ul>
                  </div>
                  
                  <div className="bg-green-50 p-4 rounded-lg border border-green-200">
                    <h4 className="text-green-900 mb-1">Pass 1, 2, ... : (B-1)-Way Merge</h4>
                    <p className="text-green-700 mb-2">
                      Use B-1 buffer pages for input (one per run) and 1 buffer page for output.
                    </p>
                    <ul className="text-green-700 space-y-1 text-sm">
                      <li>• Merge B-1 runs at a time</li>
                      <li>• Keep writing to disk when output buffer is full</li>
                      <li>• Each pass reads and writes all N pages</li>
                    </ul>
                  </div>
                </div>
              </div>

              <div>
                <h3 className="text-slate-900 mb-2">Cost Analysis</h3>
                <div className="bg-slate-100 p-4 rounded-lg space-y-2">
                  <div>
                    <strong>Number of merge passes:</strong>{' '}
                    <code className="bg-white px-2 py-1 rounded">⌈log<sub>B-1</sub>(N/B)⌉</code>
                  </div>
                  <div>
                    <strong>Total passes (including Pass 0):</strong>{' '}
                    <code className="bg-white px-2 py-1 rounded">⌈log<sub>B-1</sub>(N/B)⌉ + 1</code>
                  </div>
                  <div>
                    <strong>Total I/O cost:</strong>{' '}
                    <code className="bg-white px-2 py-1 rounded">2N × (⌈log<sub>B-1</sub>(N/B)⌉ + 1)</code>
                  </div>
                  <p className="text-slate-600 mt-2 text-sm">
                    Each pass reads and writes each page in the file (2N page operations per pass)
                  </p>
                </div>
              </div>

              <div className="bg-amber-50 p-4 rounded-lg border border-amber-200">
                <h4 className="text-amber-900 mb-2">Example: Default Configuration (N=8, B=3)</h4>
                <ul className="text-amber-700 space-y-1 mb-3">
                  <li>• Pass 0: Creates ⌈8/3⌉ = 3 sorted runs (Cost: 2×8 = 16 pages)</li>
                  <li>• Pass 1: Merge 2 runs → 2 runs remain (Cost: 2×8 = 16 pages)</li>
                  <li>• Pass 2: Merge 2 runs → 1 run (Cost: 2×8 = 16 pages)</li>
                  <li>• <strong>Total: 3 passes, 48 page I/O operations</strong></li>
                </ul>
                <h4 className="text-amber-900 mb-2">Why More Buffers = Fewer Disk Accesses</h4>
                <p className="text-amber-700 mb-2">Example: Sorting N=1000 pages</p>
                <ul className="text-amber-700 space-y-1">
                  <li>• B=3 (2-way merge): ~10 merge passes → 22,000 page I/Os</li>
                  <li>• B=11 (10-way merge): ~3 merge passes → 8,000 page I/Os</li>
                  <li>• B=101 (100-way merge): ~2 merge passes → 6,000 page I/Os</li>
                </ul>
              </div>
            </TabsContent>
          </Tabs>
        </Card>
      </div>
    </div>
  );
}
