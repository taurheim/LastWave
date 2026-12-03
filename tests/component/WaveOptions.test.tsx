import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import WaveOptions from '@/components/WaveOptions';
import { useLastWaveStore } from '@/store/appStore';

describe('WaveOptions', () => {
  const mockOnSubmit = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    useLastWaveStore.setState({
      dataSourceOptions: {},
      rendererOptions: {},
    });
  });

  it('renders username input', () => {
    render(<WaveOptions onSubmit={mockOnSubmit} />);
    expect(screen.getByPlaceholderText('last.fm username')).toBeInTheDocument();
  });

  it('renders submit button', () => {
    render(<WaveOptions onSubmit={mockOnSubmit} />);
    expect(screen.getByRole('button', { name: /Generate/i })).toBeInTheDocument();
  });

  it('renders date range selector', () => {
    render(<WaveOptions onSubmit={mockOnSubmit} />);
    expect(screen.getByText('Graph my')).toBeInTheDocument();
  });

  it('renders group-by selector inline in sentence', () => {
    render(<WaveOptions onSubmit={mockOnSubmit} />);
    expect(screen.getByText('by')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Week')).toBeInTheDocument();
  });

  it('shows the last.fm notice and blocks submit when service is last.fm', async () => {
    const user = userEvent.setup();
    render(<WaveOptions onSubmit={mockOnSubmit} />);

    await user.click(screen.getByRole('button', { name: /Generate/i }));

    expect(mockOnSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'OK' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('calls onSubmit when form is submitted with ListenBrainz', async () => {
    const user = userEvent.setup();
    useLastWaveStore.setState({ dataSourceOptions: { service: 'listenbrainz' } });
    render(<WaveOptions onSubmit={mockOnSubmit} />);

    await user.click(screen.getByRole('button', { name: /Generate/i }));

    expect(mockOnSubmit).toHaveBeenCalledTimes(1);
    expect(mockOnSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        dataSourceOptions: expect.any(Object),
        rendererOptions: expect.any(Object),
      }),
    );
  });
});
