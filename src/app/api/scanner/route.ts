// In src/app/api/scanner/route.ts

import { NextRequest, NextResponse } from 'next/server';
import devices from '@/app/dataset.json'; // Adjust path if your data folder is elsewhere
// This is a simple in-memory "database" state. 
// In a real serverless environment, this state resets on cold starts, which is fine for our simulation.
let scanIndex = 0;

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const action = searchParams.get('action');
  const mac = searchParams.get('mac');

  // --- ACTION: SCAN ---
  // Simulates a scanner discovering new devices over time.
  if (action === 'scan') {
    // Reset index if we've gone through the whole list to allow continuous scanning
    if (scanIndex >= devices.length) {
      scanIndex = 0;
    }

    // "Discover" a random number of new devices (1 to 3) in this "tick"
    const batchSize = Math.floor(Math.random() * 3) + 1;
    const newDevicesBatch = devices.slice(scanIndex, scanIndex + batchSize);
    scanIndex += batchSize;

    // Map to the summarized format needed for the main scanning table
    const discoveredDevices = newDevicesBatch.map(d => ({
      timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false }),
      device_name: d.device_name || 'Not available',
      mac_address: d.mac_address,
      rssi: d.rssi,
      estimated_distance: d.estimated_distance,
    }));

    // Simulate network delay for realism
    await new Promise(resolve => setTimeout(resolve, 400));

    return NextResponse.json(discoveredDevices);
  }

  // --- ACTION: DETAILS ---
  // Fetches all details for a single device by its MAC address.
  if (action === 'details' && mac) {
    // Find all entries for the MAC and return the last one (most recent state)
    const allInstances = devices.filter(d => d.mac_address.toLowerCase() === mac.toLowerCase());
    const device = allInstances.length > 0 ? allInstances[allInstances.length - 1] : null;

    // Simulate network and processing delay
    await new Promise(resolve => setTimeout(resolve, 800));

    if (device) {
      return NextResponse.json(device);
    } else {
      return NextResponse.json(
        { message: `Device with MAC address ${mac} not found.` },
        { status: 404 }
      );
    }
  }

  // --- Fallback for invalid requests ---
  return NextResponse.json(
    { message: 'Invalid request. Please specify a valid action (e.g., ?action=scan).' },
    { status: 400 }
  );
}