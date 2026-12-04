require "rails_helper"

RSpec.describe Seeds::Employees do
  subject(:seed) { described_class.new(count: 60, as_of:) }

  let(:as_of) { Date.new(2026, 12, 1) }

  before { load Rails.root.join("db/seeds/reference_data.rb") }

  describe "#rows" do
    let(:rows) { seed.rows }

    it "builds the requested number of employees" do
      expect(rows.size).to eq(60)
    end

    it "builds the same rows every time" do
      expect(described_class.new(count: 60, as_of:).rows).to eq(rows)
    end

    it "builds different rows for a different random seed" do
      expect(described_class.new(count: 60, as_of:, seed: 7).rows).not_to eq(rows)
    end

    it "gives every employee one to three salary changes on different days", :aggregate_failures do
      rows.each do |row|
        dates = row[:salary_changes].pluck(:effective_on)

        expect(dates.size).to be_between(1, 3)
        expect(dates.uniq).to eq(dates)
      end
    end

    it "starts the salary history on the hire date and keeps it in order up to the as-of date", :aggregate_failures do
      rows.each do |row|
        dates = row[:salary_changes].pluck(:effective_on)

        expect([ dates.first, dates == dates.sort, dates.last <= as_of ]).to eq([ row[:employee][:hire_date], true, true ])
      end
    end

    it "sets the current salary to the latest salary change", :aggregate_failures do
      rows.each do |row|
        expect(row[:employee][:current_salary]).to eq(row[:salary_changes].last[:amount])
      end
    end

    it "only ever raises salaries", :aggregate_failures do
      rows.each do |row|
        amounts = row[:salary_changes].pluck(:amount)

        expect(amounts).to eq(amounts.sort)
      end
    end

    it "gives leavers a leaving date between their last salary change and the as-of date", :aggregate_failures do
      leavers = rows.map { it[:employee] }.select { it[:status] == "left" }

      expect(leavers).not_to be_empty
      rows.select { it[:employee][:status] == "left" }.each do |row|
        expect(row[:employee][:left_on]).to be_between(row[:salary_changes].last[:effective_on], as_of)
      end
    end

    it "gives every employee a unique email" do
      emails = rows.map { it[:employee][:email] }

      expect(emails.uniq.size).to eq(emails.size)
    end

    it "builds employees and salary changes that pass validation" do
      records = rows.flat_map do |row|
        employee = Employee.new(row[:employee])
        [ employee, *row[:salary_changes].map { employee.salary_changes.build(it) } ]
      end

      expect(records).to all(be_valid)
    end

    it "rounds yen salaries to 10,000 and keeps every amount to whole currency units", :aggregate_failures do
      japan = Country.find_by!(code: "JP")
      amounts = rows.flat_map { it[:salary_changes] }.pluck(:amount)
      yen = rows.select { it[:employee][:country_id] == japan.id }.flat_map { it[:salary_changes] }.pluck(:amount)

      expect(amounts).to all(satisfy { it == it.round })
      expect(yen).to all(satisfy { (it % 10_000).zero? })
    end
  end

  describe "#insert!" do
    it "writes every employee with their salary history", :aggregate_failures do
      rows = seed.rows

      expect { seed.insert! }.to change(Employee, :count).by(60)
        .and change(SalaryChange, :count).by(rows.sum { it[:salary_changes].size })
    end

    it "links each salary history to its employee" do
      expected = seed.rows.to_h { |row| [ row[:employee][:email], row[:salary_changes].map { it.values_at(:effective_on, :amount) } ] }
      seed.insert!

      inserted = Employee.includes(:salary_changes).to_h { [ it.email, it.salary_changes.sort_by(&:effective_on).map { |c| [ c.effective_on, c.amount ] } ] }
      expect(inserted).to eq(expected)
    end

    it "keeps salaries out of the log" do
      log = StringIO.new
      allow(ActiveRecord::Base).to receive(:logger).and_return(ActiveSupport::Logger.new(log))
      seed.insert!

      expect(log.string).not_to include(seed.rows.first[:employee][:current_salary].to_s("F"))
    end
  end
end
