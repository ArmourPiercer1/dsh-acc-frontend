"""Generate the demo WarpX input file for the acc_show preset warpx_field_slice.

The generated case is synthetic: a single Gaussian electron bunch at rest,
whose electrostatic space-charge field (Ez) is written as an AMReX plotfile.
The point of the case is the *file format* (a real AMReX plotfile with a
non-constant Ez on a 3D grid), not the beam physics.

Run with the demo environment:

    .tools/envs/demo/bin/python samples/warpx-slice/make_inputs.py

Writes samples/warpx-slice/inputs. Re-run only if the case definition changes;
commit the resulting inputs file so the demo does not depend on pywarpx.
"""

from pathlib import Path

import pywarpx.picmi as picmi

HERE = Path(__file__).resolve().parent

grid = picmi.Cartesian3DGrid(
    number_of_cells=[96, 96, 96],
    lower_bound=[-12e-6, -12e-6, -12e-6],
    upper_bound=[12e-6, 12e-6, 12e-6],
    lower_boundary_conditions=["dirichlet", "dirichlet", "dirichlet"],
    upper_boundary_conditions=["dirichlet", "dirichlet", "dirichlet"],
    lower_boundary_conditions_particles=["absorbing", "absorbing", "absorbing"],
    upper_boundary_conditions_particles=["absorbing", "absorbing", "absorbing"],
    max_grid_size=96,
)

bunch = picmi.Species(
    particle_type="electron",
    name="bunch",
    charge=-1.602176634e-19,
    mass=9.1093837015e-31,
    initial_distribution=picmi.GaussianBunchDistribution(
        n_physical_particles=5.0e8,
        rms_bunch_size=[2e-6, 2e-6, 4e-6],
        centroid_position=[0.0, 0.0, 0.0],
        centroid_velocity=[0.0, 0.0, 0.0],
        rms_velocity=[0.0, 0.0, 0.0],
    ),
)

sim = picmi.Simulation(
    solver=picmi.ElectromagneticSolver(grid=grid, method="Yee", cfl=0.99),
    max_steps=1,
    verbose=0,
    initialize_self_fields=[True],
)

sim.add_species(
    bunch,
    layout=picmi.PseudoRandomLayout(n_macroparticles=2000),
)

sim.add_diagnostic(
    picmi.FieldDiagnostic(
        grid=grid,
        period=1,
        data_list=["Ez", "E"],
        write_dir="diags",
        name="field",
    )
)

if __name__ == "__main__":
    target = HERE / "inputs"
    sim.write_input_file(str(target))
    print(f"wrote {target}")
