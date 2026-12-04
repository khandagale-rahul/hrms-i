require "rails_helper"

RSpec.describe EmployeeCsv do
  def rows(employees)
    csv = described_class.new(employees).call
    CSV.parse(csv.delete_prefix(EmployeeCsv::BOM))
  end

  it "starts with a UTF-8 byte order mark, so Excel reads accented names" do
    expect(described_class.new([]).call).to start_with("\uFEFF")
  end

  it "writes a header row only when there are no employees" do
    expect(rows([])).to eq([ EmployeeCsv::HEADERS ])
  end

  context "with an employee" do
    let(:employee) do
      create(:employee, :left,
        full_name: "Zoë Müller", email: "zoe@example.com",
        country: create(:country, name: "Germany", currency: create(:currency, code: "EUR")),
        department: create(:department, name: "Engineering"),
        job_title: create(:job_title, name: "Software Engineer"),
        hire_date: Date.new(2021, 3, 1), current_salary: "54000.5").reload
    end

    it "writes the column headers first" do
      expect(rows([ employee ]).first).to eq([ "Employee code", "Full name", "Email", "Country", "Department", "Job title",
                                               "Currency", "Current salary", "Status", "Hire date", "Left on" ])
    end

    it "writes one row per employee with names, a two-decimal salary and ISO dates" do
      expect(rows([ employee ]).last).to eq([ employee.employee_code, "Zoë Müller", "zoe@example.com", "Germany", "Engineering",
                                              "Software Engineer", "EUR", "54000.50", "left", "2021-03-01", "2025-06-30" ])
    end
  end

  it "leaves the leaving date empty for an active employee" do
    expect(rows([ create(:employee) ]).last.last).to be_nil
  end

  it "keeps the given order" do
    first, second = create_list(:employee, 2)

    expect(rows([ second, first ]).drop(1).map(&:first)).to eq([ second.reload.employee_code, first.reload.employee_code ])
  end

  it "prefixes cells that a spreadsheet would run as a formula", :aggregate_failures do
    names = [ "=HYPERLINK(\"x\")", "+1", "-2", "@SUM(A1)", "\tTab", "\rReturn" ]
    employees = names.each_with_index.map { |name, i| create(:employee, full_name: name, email: "f#{i}@example.com") }

    expect(rows(employees).drop(1).map(&:second)).to eq(names.map { "'#{it}" })
  end

  it "leaves ordinary text alone, including a hyphen inside a name" do
    expect(rows([ create(:employee, full_name: "Anne-Marie O'Neil") ]).last.second).to eq("Anne-Marie O'Neil")
  end
end
