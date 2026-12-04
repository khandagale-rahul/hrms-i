module Seeds
  # Builds realistic, deterministic employees with salary history and bulk-inserts them.
  # The same seed and as-of date always give the same data.
  class Employees
    AS_OF = Date.new(2026, 12, 1)
    FIRST_HIRE = Date.new(2014, 1, 1)
    LEAVER_SHARE = 0.1
    BATCH_SIZE = 1_000

    # Share of headcount (out of 100), salary level against the US, and name region.
    COUNTRIES = {
      "US" => [ 30, "1.00", :english ],
      "IN" => [ 20, "0.25", :indian ],
      "GB" => [ 10, "0.80", :english ],
      "DE" => [ 8, "0.80", :european ],
      "CA" => [ 7, "0.80", :english ],
      "FR" => [ 6, "0.70", :european ],
      "NL" => [ 5, "0.80", :european ],
      "AU" => [ 5, "0.80", :english ],
      "JP" => [ 5, "0.60", :japanese ],
      "SG" => [ 4, "0.75", :singaporean ]
    }.freeze

    # Share of headcount (out of 100), department, and US base salary in USD.
    JOBS = {
      "Software Engineer" => [ 20, "Engineering", 110_000 ],
      "Senior Software Engineer" => [ 12, "Engineering", 145_000 ],
      "Staff Engineer" => [ 4, "Engineering", 185_000 ],
      "Engineering Manager" => [ 4, "Engineering", 175_000 ],
      "Product Manager" => [ 6, "Product", 135_000 ],
      "Product Designer" => [ 6, "Design", 105_000 ],
      "Account Executive" => [ 10, "Sales", 90_000 ],
      "Sales Manager" => [ 4, "Sales", 130_000 ],
      "Marketing Specialist" => [ 6, "Marketing", 75_000 ],
      "Support Specialist" => [ 10, "Customer Support", 50_000 ],
      "Support Lead" => [ 4, "Customer Support", 70_000 ],
      "Financial Analyst" => [ 4, "Finance", 85_000 ],
      "Accountant" => [ 3, "Finance", 70_000 ],
      "HR Business Partner" => [ 3, "People", 90_000 ],
      "Recruiter" => [ 4, "People", 70_000 ]
    }.freeze

    # Salaries are rounded to these units; anything else to 100.
    ROUNDING = { "JPY" => 10_000, "INR" => 1_000 }.freeze

    NAMES = {
      english: [
        %w[James Mary Robert Patricia John Jennifer Michael Linda David Emily William Sarah Daniel Olivia Thomas Emma],
        %w[Smith Johnson Williams Brown Jones Miller Davis Wilson Taylor Clark Walker Hall Young King Wright Scott]
      ],
      european: [
        %w[Lukas Anna Jonas Sophie Louis Camille Daan Lotte Felix Marie Hugo Julia Lars Emma Paul Lea],
        %w[Muller Schmidt Fischer Weber Martin Bernard Dubois Moreau Janssen Visser Bakker Meyer Laurent Petit Wagner Smit]
      ],
      indian: [
        %w[Aarav Priya Rohan Ananya Vikram Kavya Arjun Diya Rahul Sneha Karan Isha Aditya Neha Sanjay Pooja],
        %w[Sharma Patel Gupta Singh Kumar Reddy Iyer Nair Joshi Mehta Rao Desai Verma Kapoor Menon Shah]
      ],
      singaporean: [
        %w[Wei Hui Jun Mei Kai Ling Ming Xin Hao Yan Rajesh Siti Aisyah Daniel Rachel Marcus],
        %w[Tan Lim Lee Ng Ong Wong Goh Chua Chan Koh Teo Ang Yeo Tay Ho Low]
      ],
      japanese: [
        %w[Haruto Yui Sota Hina Ren Aoi Yuto Sakura Riku Mei Kaito Yuna Daiki Rin Kenta Saki],
        %w[Sato Suzuki Takahashi Tanaka Watanabe Ito Yamamoto Nakamura Kobayashi Kato Yoshida Yamada Sasaki Mori Abe Ikeda]
      ]
    }.freeze

    def initialize(count:, as_of: AS_OF, seed: 42)
      @count = count
      @as_of = as_of
      @seed = seed
    end

    # [{ employee: {...}, salary_changes: [{...}] }, ...]; writes nothing.
    def rows
      @rows ||= build_rows
    end

    # SQL logging is silenced: bulk inserts inline salaries and emails, which must stay out of logs.
    def insert!
      silence_sql_log { insert_rows }
    end

    private

    def insert_rows
      Employee.transaction do
        rows.each_slice(BATCH_SIZE) do |batch|
          ids = Employee.insert_all!(batch.pluck(:employee), returning: %w[id email]).rows.to_h { |id, email| [ email, id ] }
          changes = batch.flat_map do |row|
            employee_id = ids.fetch(row[:employee][:email])
            row[:salary_changes].map { it.merge(employee_id:) }
          end
          SalaryChange.insert_all!(changes)
        end
      end
    end

    def silence_sql_log(&)
      logger = ActiveRecord::Base.logger
      logger ? logger.silence(&) : yield
    end

    def build_rows
      random = Random.new(@seed)
      countries = Country.includes(:currency).index_by(&:code)
      departments = Department.pluck(:name, :id).to_h
      job_titles = JobTitle.pluck(:name, :id).to_h

      Array.new(@count) do |index|
        country = countries.fetch(pick(COUNTRIES, random))
        job = pick(JOBS, random)
        build_row(index + 1, random, country:, job:,
          department_id: departments.fetch(JOBS[job][1]), job_title_id: job_titles.fetch(job))
      end
    end

    def build_row(number, random, country:, job:, department_id:, job_title_id:)
      first_names, last_names = NAMES.fetch(COUNTRIES[country.code][2])
      first_name = first_names.sample(random:)
      last_name = last_names.sample(random:)
      hire_date = random_date(FIRST_HIRE, @as_of, random)
      salary_changes = salary_history(hire_date, starting_salary(country, job, random), country.currency.code, random)
      left_on = random_date(salary_changes.last[:effective_on], @as_of, random) if random.rand < LEAVER_SHARE

      {
        employee: {
          full_name: "#{first_name} #{last_name}",
          email: "#{first_name}.#{last_name}.#{number}@acme.example".downcase,
          country_id: country.id,
          department_id:,
          job_title_id:,
          hire_date:,
          status: left_on ? "left" : "active",
          left_on:,
          current_salary: salary_changes.last[:amount]
        },
        salary_changes:
      }
    end

    # Local-currency salary: US base for the job, scaled to the country, +/- 15%.
    def starting_salary(country, job, random)
      usd = BigDecimal(JOBS[job][2]) * BigDecimal(COUNTRIES[country.code][1]) * random.rand(85..115) / 100
      usd / country.currency.usd_rate
    end

    # The first change is on the hire date; up to two raises of 3-12% follow on later days.
    def salary_history(hire_date, starting_salary, currency_code, random)
      days_since_hire = (@as_of - hire_date).to_i
      raises = [ random.rand(0..2), days_since_hire ].min
      raise_days = Set.new
      raise_days << random.rand(1..days_since_hire) while raise_days.size < raises
      raise_dates = raise_days.sort.map { hire_date + it }

      amount = starting_salary
      [ hire_date, *raise_dates ].each_with_index.map do |effective_on, index|
        amount *= BigDecimal(100 + random.rand(3..12)) / 100 if index.positive?
        { effective_on:, amount: round_salary(amount, currency_code) }
      end
    end

    def round_salary(amount, currency_code)
      unit = ROUNDING.fetch(currency_code, 100)
      [ (amount / unit).round * unit, unit ].max.to_d
    end

    def random_date(from, to, random)
      from + random.rand(0..(to - from).to_i)
    end

    def pick(weighted, random)
      target = random.rand(100)
      weighted.each do |key, (share, *)|
        return key if target < share

        target -= share
      end
    end
  end
end
