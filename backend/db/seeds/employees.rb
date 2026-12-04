# Seeds 10,000 demo employees once; skipped if any employees exist.
# To start over in development: bin/rails db:seed:replant
if Employee.exists?
  puts "Employees already present, skipping the employee seed"
else
  started = Process.clock_gettime(Process::CLOCK_MONOTONIC)
  Seeds::Employees.new(count: 10_000).insert!
  elapsed = Process.clock_gettime(Process::CLOCK_MONOTONIC) - started
  puts format("Seeded %d employees and %d salary changes in %.1fs", Employee.count, SalaryChange.count, elapsed)
end
