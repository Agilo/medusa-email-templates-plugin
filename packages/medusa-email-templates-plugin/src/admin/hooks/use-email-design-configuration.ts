import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { sdk } from '../lib/sdk';
import type {
  EmailDesignConfigurationResponse,
  EmailTemplatePreview,
  SaveEmailDesignConfigurationPayload,
} from '../lib/types';

export const emailDesignConfigurationQueryKey = [
  'email',
  'design',
  'configuration',
] as const;

const designPath = '/admin/email/design';

export const useEmailDesignConfiguration = () =>
  useQuery({
    queryKey: emailDesignConfigurationQueryKey,
    queryFn: () =>
      sdk.client.fetch<EmailDesignConfigurationResponse>(designPath),
  });

export const useSaveEmailDesignConfiguration = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: SaveEmailDesignConfigurationPayload) =>
      sdk.client.fetch<EmailDesignConfigurationResponse>(designPath, {
        method: 'POST',
        body: payload,
      }),
    onSuccess: (data) => {
      queryClient.setQueryData(emailDesignConfigurationQueryKey, data);
      queryClient.invalidateQueries({
        queryKey: emailDesignConfigurationQueryKey,
      });
    },
  });
};

export const useResetEmailDesignConfiguration = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () =>
      sdk.client.fetch<EmailDesignConfigurationResponse>(designPath, {
        method: 'DELETE',
      }),
    onSuccess: (data) => {
      queryClient.setQueryData(emailDesignConfigurationQueryKey, data);
      queryClient.invalidateQueries({
        queryKey: emailDesignConfigurationQueryKey,
      });
    },
  });
};

export const useEmailDesignPreview = (
  templateKey: string,
  designConfiguration?: SaveEmailDesignConfigurationPayload,
) =>
  useQuery({
    queryKey: ['email', 'design', 'preview', templateKey, designConfiguration],
    queryFn: () =>
      sdk.client.fetch<{ preview: EmailTemplatePreview }>(
        `/admin/email/templates/${encodeURIComponent(templateKey)}/preview`,
        {
          method: 'POST',
          body: designConfiguration
            ? { design_configuration: designConfiguration }
            : {},
        },
      ),
    enabled: Boolean(templateKey),
    // Keep the last render on screen while a changed design re-renders.
    placeholderData: keepPreviousData,
  });
