import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { SimulationState } from '../types';
import { api } from '../services/api';

interface SimulationContextType {
  state: SimulationState;
  lastTickTimestamp: string;
  refreshKey: number;
  start: () => Promise<void>;
  pause: () => Promise<void>;
  setSpeed: (speed: number) => Promise<void>;
  injectScenario: (scenario: string, lineId?: number, machineId?: number) => Promise<any>;
  resetDemo: () => Promise<void>;
  triggerManualTick: () => Promise<void>;
}

const defaultState: SimulationState = {
  is_running: true,
  speed_multiplier: 1.0,
  active_scenario: 'Normal',
  tick_count: 0
};

const SimulationContext = createContext<SimulationContextType | undefined>(undefined);

export const SimulationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<SimulationState>(defaultState);
  const [lastTickTimestamp, setLastTickTimestamp] = useState<string>(new Date().toISOString());
  const [refreshKey, setRefreshKey] = useState<number>(0);

  const fetchState = useCallback(async () => {
    try {
      const data = await api.getSimulationState();
      setState(data);
    } catch {
      // fallback
    }
  }, []);

  useEffect(() => {
    fetchState();

    // WebSocket connection for live tick signals
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    let ws: WebSocket | null = null;
    let reconnectTimeout: any = null;

    function connectWs() {
      try {
        ws = new WebSocket(wsUrl);
        ws.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            if (data.type === 'TICK') {
              setLastTickTimestamp(data.timestamp || new Date().toISOString());
              setState(prev => ({
                ...prev,
                tick_count: data.tick_count,
                active_scenario: data.scenario
              }));
              // Increment refreshKey so active charts & views refresh automatically!
              setRefreshKey(k => k + 1);
            }
          } catch {
            // ignore non-json
          }
        };

        ws.onclose = () => {
          reconnectTimeout = setTimeout(connectWs, 3000);
        };
      } catch {
        reconnectTimeout = setTimeout(connectWs, 3000);
      }
    }

    connectWs();

    // Fallback polling tick every 3s in case WebSockets is blocked
    const pollInterval = setInterval(() => {
      fetchState();
    }, 3000);

    return () => {
      if (ws) ws.close();
      clearTimeout(reconnectTimeout);
      clearInterval(pollInterval);
    };
  }, [fetchState]);

  const start = async () => {
    await api.startSimulation();
    await fetchState();
  };

  const pause = async () => {
    await api.pauseSimulation();
    await fetchState();
  };

  const setSpeed = async (speed: number) => {
    await api.setSimulationSpeed(speed);
    await fetchState();
  };

  const injectScenario = async (scenario: string, lineId: number = 1, machineId?: number) => {
    const res = await api.injectScenario(scenario, lineId, machineId);
    await fetchState();
    setRefreshKey(k => k + 1);
    return res;
  };

  const resetDemo = async () => {
    await api.resetDemoDataset();
    await fetchState();
    setRefreshKey(k => k + 1);
  };

  const triggerManualTick = async () => {
    await api.tickSimulation();
    await fetchState();
    setRefreshKey(k => k + 1);
  };

  return (
    <SimulationContext.Provider
      value={{
        state,
        lastTickTimestamp,
        refreshKey,
        start,
        pause,
        setSpeed,
        injectScenario,
        resetDemo,
        triggerManualTick
      }}
    >
      {children}
    </SimulationContext.Provider>
  );
};

export const useSimulation = () => {
  const context = useContext(SimulationContext);
  if (!context) {
    throw new Error('useSimulation must be used within a SimulationProvider');
  }
  return context;
};

