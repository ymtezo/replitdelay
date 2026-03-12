import { useQueryClient } from "@tanstack/react-query";
import { 
  useGetDelays, 
  useGetDelayRanking, 
  useFetchLatestDelays,
  getGetDelaysQueryKey
} from "@workspace/api-client-react";

// Fetch current delays with auto-refresh every 5 minutes
export function useDelaysData() {
  return useGetDelays({
    query: {
      refetchInterval: 300000, // 5 minutes
      staleTime: 60000, // 1 minute
      retry: 2,
    }
  });
}

// Fetch ranking data based on type (station or line)
export function useDelayRankingData(type: 'station' | 'line') {
  return useGetDelayRanking(
    { type, limit: 30 },
    {
      query: {
        refetchInterval: 300000,
        staleTime: 60000,
        retry: 2,
      }
    }
  );
}

// Mutation to trigger backend fetch from external sources
export function useUpdateDelays() {
  const queryClient = useQueryClient();
  
  return useFetchLatestDelays({
    mutation: {
      onSuccess: () => {
        // Invalidate map data
        queryClient.invalidateQueries({ queryKey: getGetDelaysQueryKey() });
        // Invalidate ranking data (target the base path of the ranking queries)
        queryClient.invalidateQueries({ queryKey: ['/api/delays/ranking'] });
      },
    }
  });
}
